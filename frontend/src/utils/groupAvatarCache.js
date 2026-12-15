import { reactive } from 'vue';
import { socket } from './socket';

// 群成员头像轻量内存缓存，避免列表和顶栏重复请求 get_group_profile
export const groupMembersCache = reactive({});
const inflightRequests = new Set();

export function ensureGroupMembersLoaded(groupId) {
  if (!groupId || !String(groupId).startsWith('group_')) return;
  if (Array.isArray(groupMembersCache[groupId]) && groupMembersCache[groupId].length > 0) return;
  if (inflightRequests.has(groupId)) return;
  inflightRequests.add(groupId);
  socket.emit('get_group_profile', groupId, (data) => {
    inflightRequests.delete(groupId);
    if (data && Array.isArray(data.members)) {
      groupMembersCache[groupId] = data.members.slice(0, 4).map((m) => ({
        username: m.username || '',
        nickname: m.nickname || m.username || '群',
        avatar: m.avatar || ''
      }));
    }
  });
}

export function updateGroupMembersCache(groupId, members) {
  if (!groupId || !Array.isArray(members)) return;
  groupMembersCache[groupId] = members.slice(0, 4).map((m) => ({
    username: m.username || '',
    nickname: m.nickname || m.username || '群',
    avatar: m.avatar || ''
  }));
}
