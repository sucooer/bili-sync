import type { SysInfo, TaskStatus } from './types';
import { toast } from 'solid-sonner';

// 支持的事件类型
// 服务器事件响应格式
interface Events {
	logs: string;
	tasks: TaskStatus;
	sysInfo: SysInfo;
}
type Topic = keyof Events;
// 客户端事件请求格式
type ClientEvent = { subscribe: Topic } | { unsubscribe: Topic };
// 回调函数类型定义
type Subscriptions = { [K in Topic]: Set<(message: Events[K]) => void> };

export class Realtime {
	private readonly listeners: Subscriptions = {
		logs: new Set(),
		tasks: new Set(),
		sysInfo: new Set()
	};
	private socket?: WebSocket;
	private retryTimer?: ReturnType<typeof setTimeout>;
	private attempts = 0;
	private credential = '';
	// 已通过 /api/config 或任一成功请求验证的 token；未验证前不建立连接，
	// 避免拿失效 token 反复重连（fork 的 authVerified 逻辑）
	private verifiedFor: string | null = null;
	private verifying: Promise<void> | null = null;

	subscribe<K extends Topic>(token: string, topic: K, callback: (message: Events[K]) => void) {
		const credential = token.trim();
		if (this.credential !== credential) {
			// token 变化时断开旧连接，但保留已有订阅，验证通过后自动恢复
			this.disconnect(true);
			this.credential = credential;
		}
		const list: Set<(message: Events[K]) => void> = this.listeners[topic];
		list.add(callback);
		if (list.size === 1) this.send({ subscribe: topic });
		if (!this.socket && !this.retryTimer) this.connect();
		return () => {
			if (!list.delete(callback) || list.size) return;
			// 取消订阅事件
			this.send({ unsubscribe: topic });
			if (!this.active().length) this.disconnect();
		};
	}
	private active() {
		return (Object.keys(this.listeners) as Topic[]).filter((k) => this.listeners[k].size);
	}
	// 任一 API 请求成功即证明 token 有效：记录验证结果并恢复保留的订阅
	markAuthVerified(token: string) {
		const credential = token.trim();
		if (!credential) return;
		this.verifiedFor = credential;
		if (!this.credential) this.credential = credential;
		if (this.credential === credential && !this.socket && !this.retryTimer) this.connect();
	}
	// token 失效：断开连接并清除验证状态，保留订阅等待重新认证
	markAuthInvalid() {
		this.verifiedFor = null;
		this.disconnect(true);
		this.credential = '';
	}
	// token 变更：同上；若新 token 刚被验证过（如认证请求成功后保存），保留验证结果
	onAuthTokenChanged(next: string) {
		if (this.verifiedFor !== next.trim()) this.verifiedFor = null;
		this.disconnect(true);
		this.credential = '';
	}
	private verify() {
		const credential = this.credential;
		if (!credential || this.verifying) return;
		this.verifying = fetch('/api/config', { headers: { Authorization: credential } })
			.then((response) => {
				if (response.ok && this.credential === credential) this.markAuthVerified(credential);
			})
			.catch(() => {
				// 验证请求失败时不连接，也不进入重连循环；下一次成功请求会恢复
			})
			.finally(() => {
				this.verifying = null;
			});
	}
	// 连接 WebSocket（token 未验证时先验证，见 verify）
	private connect() {
		if (!this.credential || !this.active().length) return;
		if (this.verifiedFor !== this.credential) {
			this.verify();
			return;
		}
		try {
			const protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
			// 使用 base64URL no padding 编码 token 以避免特殊字符问题
			const encoded = btoa(this.credential)
				.replace(/\+/g, '-')
				.replace(/\//g, '_')
				.replace(/=+$/, '');
			const socket = new WebSocket(`${protocol}//${location.host}/api/ws`, encoded);
			this.socket = socket;
			socket.onopen = () => {
				if (this.socket !== socket) return;
				this.attempts = 0;
				this.verifiedFor = this.credential;
				for (const topic of this.active()) this.send({ subscribe: topic });
			};
			socket.onmessage = (event) => {
				if (this.socket !== socket) return;
				try {
					const { logs, tasks, sysInfo }: Partial<Events> = JSON.parse(event.data);
					if (typeof logs === 'string') this.listeners.logs.forEach((fn) => fn(logs));
					if (tasks) this.listeners.tasks.forEach((fn) => fn(tasks));
					if (sysInfo) this.listeners.sysInfo.forEach((fn) => fn(sysInfo));
				} catch {
					toast.error('解析 WebSocket 消息失败', { id: 'ws-message' });
				}
			};
			socket.onclose = () => {
				if (socket === this.socket) {
					this.socket = undefined;
					this.retry();
				}
			};
		} catch {
			this.retry();
		}
	}
	private send(message: ClientEvent) {
		if (this.socket?.readyState === WebSocket.OPEN) this.socket.send(JSON.stringify(message));
	}
	private retry() {
		if (!this.credential || !this.active().length) return;
		if (this.attempts >= 5) {
			toast.error('WebSocket 连接失败，请刷新页面重试', { id: 'ws' });
			return;
		}
		this.retryTimer = setTimeout(
			() => {
				this.retryTimer = undefined;
				this.connect();
			},
			1000 * 2 ** this.attempts++
		);
	}
	// preserve=true 时保留订阅（token 变更/失效后重新认证可自动恢复），
	// 主动断开则清空订阅与验证状态
	disconnect(preserve = false) {
		const socket = this.socket;
		this.socket = undefined;
		socket?.close();
		clearTimeout(this.retryTimer);
		this.retryTimer = undefined;
		this.attempts = 0;
		if (!preserve) {
			this.credential = '';
			this.verifiedFor = null;
			for (const topic of this.active()) this.listeners[topic].clear();
		}
	}
}
export const realtime = new Realtime();
