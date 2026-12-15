// 文件路径: src/composables/useChat.js

import { ref, reactive, watch, onMounted, onUnmounted, nextTick, computed } from 'vue';
import { socket } from '../utils/socket';
import { resolveMediaUrl } from '../utils/endpoint';

// 全局状态，跨组件保持上传进度和消息缓存（严格按账号隔离，防止切换账号串号）
const globalUploadingFiles = ref([]);
const globalMessagesCache = reactive({});
const cacheFlushTimers = new Map();

export function getChatHistoryKey(user, targetId) {
    const safeUser = String(user || localStorage.getItem('wechat_username') || 'Guest').trim();
    return `chat_history_${safeUser}_${targetId}`;
}

function belongsToConversation(msg, user, targetId, isGroup) {
    if (!msg || typeof msg !== 'object') return false;
    if (isGroup || String(targetId || '').startsWith('group_')) {
        return msg.receiver === targetId || msg.group_id === targetId || !msg.receiver;
    }
    const sender = String(msg.sender || '');
    const receiver = String(msg.receiver || '');
    if (!sender && !receiver) return true;
    const u = String(user || '');
    const t = String(targetId || '');
    return (sender === u && receiver === t) || (sender === t && receiver === u);
}

export function clearAllChatRuntimeCache(purgeLegacyStorage = true) {
    cacheFlushTimers.forEach((timerId) => clearTimeout(timerId));
    cacheFlushTimers.clear();
    Object.keys(globalMessagesCache).forEach((k) => {
        delete globalMessagesCache[k];
    });
    globalUploadingFiles.value = [];
    if (purgeLegacyStorage && typeof localStorage !== 'undefined') {
        try {
            const removeKeys = [
                'friends_cache',
                'recent_quick_actions',
                'discover_moments_cache',
                'has_new_order'
            ];
            removeKeys.forEach((k) => localStorage.removeItem(k));
            for (let i = localStorage.length - 1; i >= 0; i--) {
                const k = localStorage.key(i);
                if (!k) continue;
                // 清理旧版无账号前缀的 chat_history_* 及 viewer 相关的 profile_cache_*，彻底杜绝切换账号串号
                if (k.startsWith('chat_history_') || k.startsWith('profile_cache_')) {
                    localStorage.removeItem(k);
                }
            }
        } catch (_) {}
    }
}

export function useChat(props, emit) {
    const currentUser = ref(localStorage.getItem('wechat_username') || 'Guest');
    const messages = ref([]);
    const isLoadingMore = ref(false);
    const hasMore = ref(true);
    const lastSeenTime = ref(null);
    const chatStreak = ref(0);
    const isSyncingInitialHistory = ref(false);

    // 3.0 极速自适应静态资源路径解析（自动直连本机或走 HTTP/2 加速）
    const getFileUrl = (url) => resolveMediaUrl(url);
    const checkIsImage = (msg) => {
        if (msg.type === 'image') return true;
        const fName = msg.file_name || msg.fileName || ''; 
        if (msg.type === 'file' && fName) return /\.(jpeg|jpg|gif|png|webp|bmp)$/i.test(fName.toLowerCase()); 
        return msg.type === 'file' && msg.content && /\.(jpeg|jpg|gif|png|webp|bmp)(\?|$)/i.test(msg.content.toLowerCase()); 
    };

    const checkIsVideo = (msg) => {
        if (msg.type === 'video') return true;
        const fName = msg.file_name || msg.fileName || '';
        const url = msg.content || '';
        return /\.(mp4|webm|mov|mkv|m3u8)$/i.test(fName) || /\.(mp4|webm|mov|mkv|m3u8)(\?|$)/i.test(url);
    };

    // 缓存机制
    const safeSetItem = (key, value) => { 
        try { localStorage.setItem(key, value); } 
        catch (e) { 
            for (let i = localStorage.length - 1; i >= 0; i--) { 
                const k = localStorage.key(i); 
                if (k && k.startsWith('chat_history_')) localStorage.removeItem(k); 
            } 
            try { localStorage.setItem(key, value); } catch(err) {} 
        } 
    };

    // 防抖 + 空闲异步缓存落盘，绝不在动画帧/进入会话瞬间同步 JSON.stringify 阻塞安卓主线程
    const saveToCache = (targetId, msgs) => {
        if (!targetId || !Array.isArray(msgs)) return;
        const activeUser = localStorage.getItem('wechat_username') || currentUser.value || 'Guest';
        currentUser.value = activeUser;
        const cacheKey = getChatHistoryKey(activeUser, targetId);
        const prevTimer = cacheFlushTimers.get(cacheKey);
        if (prevTimer) clearTimeout(prevTimer);
        const snapshot = msgs.slice(-80);
        const runWrite = () => {
            cacheFlushTimers.delete(cacheKey);
            // 若在延迟落盘期间已经退出或切换了账号，严禁将旧账号记录写盘
            if ((localStorage.getItem('wechat_username') || 'Guest') !== activeUser) return;
            const lightHistory = snapshot.map(m => {
                if (m.content && typeof m.content === 'string' && m.content.length > 2000 && !m.content.startsWith('http') && !m.content.startsWith('{'))
                    return { ...m, content: '【旧版超大文件已过滤】' };
                return m;
            });
            safeSetItem(cacheKey, JSON.stringify(lightHistory));
        };
        const t = setTimeout(() => {
            if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
                window.requestIdleCallback(runWrite, { timeout: 600 });
            } else {
                runWrite();
            }
        }, 280);
        cacheFlushTimers.set(cacheKey, t);
    };

    // 初始化拉取数据
    const initChatData = (newId) => {
        const activeUser = localStorage.getItem('wechat_username') || 'Guest';
        currentUser.value = activeUser;
        hasMore.value = true; 
        lastSeenTime.value = null; 
        chatStreak.value = 0; 
        isSyncingInitialHistory.value = true;
        
        if (newId.startsWith('app_')) { isSyncingInitialHistory.value = false; return; } // 小程序由外部单独处理

        const cacheKey = getChatHistoryKey(activeUser, newId);
        if (globalMessagesCache[cacheKey]) { 
            messages.value = globalMessagesCache[cacheKey].filter((m) =>
                belongsToConversation(m, activeUser, newId, props.isGroup)
            ); 
        } else {
            const cachedStr = localStorage.getItem(cacheKey);
            if (cachedStr) { 
                try { 
                    const parsed = JSON.parse(cachedStr); 
                    const safeList = Array.isArray(parsed)
                        ? parsed.filter((m) => belongsToConversation(m, activeUser, newId, props.isGroup))
                        : [];
                    messages.value = safeList; 
                    globalMessagesCache[cacheKey] = safeList; 
                } catch(e) { messages.value = []; } 
            } else { messages.value = []; }
        }

        // 拉取最新漫游消息（智能合并，绝不粗暴覆盖已翻出的更早历史记录，避免触发列表闪回原点）
        socket.emit('get_history', { target: newId, offset: 0 }, (historyMsgs) => {
            if (props.targetId !== newId) return;
            if ((localStorage.getItem('wechat_username') || 'Guest') !== activeUser) return;
            const finishSync = () => {
                nextTick(() => {
                    if (props.targetId === newId) isSyncingInitialHistory.value = false;
                });
            };
            if (!Array.isArray(historyMsgs) || historyMsgs.length === 0) {
                messages.value = [];
                delete globalMessagesCache[cacheKey];
                try { localStorage.removeItem(cacheKey); } catch (_) {}
                finishSync();
                return;
            }
            const current = Array.isArray(messages.value)
                ? messages.value.filter((m) => belongsToConversation(m, activeUser, newId, props.isGroup))
                : [];
            if (current.length === 0) {
                messages.value = historyMsgs;
                globalMessagesCache[cacheKey] = historyMsgs;
                saveToCache(newId, historyMsgs);
                finishSync();
                return;
            }
            // 若当前已展示相同尾部且长度一致、状态无变更，直接跳过替换以保持滚动 0 抖动
            const curLast = current[current.length - 1];
            const srvLast = historyMsgs[historyMsgs.length - 1];
            if (
                current.length === historyMsgs.length &&
                curLast && srvLast &&
                String(curLast.id || curLast.client_id) === String(srvLast.id || srvLast.client_id) &&
                curLast.is_read === srvLast.is_read &&
                curLast.content === srvLast.content
            ) {
                finishSync();
                return;
            }
            // 智能合并：仅保留同账号同会话的更早历史消息，并用服务端最新 60 条同步尾部
            const serverIdSet = new Set(historyMsgs.map((m) => String(m.id || m.client_id)));
            const firstServerId = historyMsgs[0]?.id;
            const olderKept = current.filter((m) => {
                if (!belongsToConversation(m, activeUser, newId, props.isGroup)) return false;
                const key = String(m.id || m.client_id);
                if (serverIdSet.has(key)) return false;
                if (firstServerId && m.id && Number(m.id) < Number(firstServerId)) return true;
                return false;
            });
            const merged = [...olderKept, ...historyMsgs];
            messages.value = merged;
            globalMessagesCache[cacheKey] = merged;
            saveToCache(newId, merged);
            finishSync();
        });
        
        if (!props.isGroup) { 
            socket.emit('get_last_seen', newId, (lastSeen) => { if (props.targetId === newId) lastSeenTime.value = lastSeen; }); 
            socket.emit('get_chat_streak', newId, (streak) => { if (props.targetId === newId) chatStreak.value = streak; });
            socket.emit('mark_read', newId);
        }
    };

    // Socket 事件处理核心
    const handleInnerReceiveMessage = (msg) => {
        let targetSession = msg.receiver.startsWith('group_') ? msg.receiver : (msg.sender === currentUser.value ? msg.receiver : msg.sender);
        if (props.targetId === targetSession) {
            let isUpdate = false; 
            const currentMsgs = [...messages.value];
            if (msg.id) {
                const idx = currentMsgs.findIndex(m => m.id === msg.id);
                if (idx !== -1) { currentMsgs[idx] = msg; isUpdate = true; }
            }
            if (!isUpdate && msg.client_id) { 
                const idx = currentMsgs.findIndex(m => m.client_id === msg.client_id); 
                if (idx !== -1) { currentMsgs[idx] = msg; isUpdate = true; } 
            }
            if (!isUpdate) currentMsgs.push(msg);
            messages.value = currentMsgs; 
            globalMessagesCache[getChatHistoryKey(currentUser.value, props.targetId)] = currentMsgs; 
            saveToCache(props.targetId, messages.value);
            
            if (msg.sender === props.targetId && !props.isGroup) {
                socket.emit('mark_read', props.targetId);
                socket.emit('get_chat_streak', props.targetId, (streak) => { chatStreak.value = streak; });
            }
        }
    };

    const handleMessageRecalled = (data) => {
        const currentMsgs = [...messages.value];
        const idx = currentMsgs.findIndex(m => (m.id && String(m.id) === String(data.msgId)) || (m.client_id && m.client_id === data.clientId));
        if (idx !== -1) {
            currentMsgs[idx] = { ...currentMsgs[idx], type: 'system', content: '撤回了一条消息' };
            messages.value = currentMsgs; 
            globalMessagesCache[getChatHistoryKey(currentUser.value, props.targetId)] = currentMsgs; 
            saveToCache(props.targetId, messages.value);
        }
    };

    const handleMessagesRead = (data) => {
        if (data.receiver === props.targetId) {
            messages.value = messages.value.map(m => {
                if (m.sender === currentUser.value) { return { ...m, is_read: 1 }; }
                return m;
            });
            globalMessagesCache[getChatHistoryKey(currentUser.value, props.targetId)] = messages.value; 
            saveToCache(props.targetId, messages.value);
        }
    };

    const handleMessageUpdated = (data) => {
        const currentMsgs = [...messages.value];
        const idx = currentMsgs.findIndex(m => m.id === data.msgId || m.client_id === data.msgId);
        if(idx !== -1){
            currentMsgs[idx] = { ...currentMsgs[idx], ...data };
            messages.value = currentMsgs; 
            globalMessagesCache[getChatHistoryKey(currentUser.value, props.targetId)] = currentMsgs;
            saveToCache(props.targetId, currentMsgs);
        }
    };

    // 生命周期挂载监听
    onMounted(() => { 
        socket.on('receive_message', handleInnerReceiveMessage); 
        socket.on('message_recalled', handleMessageRecalled); 
        socket.on('messages_read', handleMessagesRead);
        socket.on('message_read', handleMessagesRead);
        socket.on('message_updated', handleMessageUpdated);
        socket.on('update_message', handleInnerReceiveMessage);
    });

    onUnmounted(() => { 
        socket.off('receive_message', handleInnerReceiveMessage); 
        socket.off('message_recalled', handleMessageRecalled); 
        socket.off('messages_read', handleMessagesRead);
        socket.off('message_read', handleMessagesRead);
        socket.off('message_updated', handleMessageUpdated);
        socket.off('update_message', handleInnerReceiveMessage);
    });

    watch(() => props.targetId, (newId) => {
        if (newId) initChatData(newId);
    }, { immediate: true });

    return {
        currentUser,
        messages,
        isLoadingMore,
        hasMore,
        lastSeenTime,
        chatStreak,
        isSyncingInitialHistory,
        globalUploadingFiles,
        getFileUrl,
        checkIsImage,
        checkIsVideo,
        saveToCache
    };
}