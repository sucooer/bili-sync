import { createSignal, For, Show } from 'solid-js';
import { toast } from 'solid-sonner';
import { api } from '~/api';
import { report } from '~/api/client';
import type { OpenListAuth, YoutubeVideoFormat } from '~/api/types';
import { createRequest } from '~/lib/request';
import { Button, Toggle } from '~/components/ui/controls';
import { Field, Flag } from './Fields';
import type { SettingsForm } from './form';

const grid = 'grid gap-6 lg:grid-cols-2';
const skipOptions = [
	['no_poster', '跳过视频封面'],
	['no_video_nfo', '跳过视频 NFO'],
	['no_subtitle', '跳过字幕']
] as const;

// YouTube Cookie 独立于配置表单保存（粘贴 cookies.txt 内容，页面不回显明文）
function YoutubeCookie() {
	const status = createRequest(
		() => null,
		(_, signal) => api.youtubeStatus(signal)
	);
	const [text, setText] = createSignal('');
	const [saving, setSaving] = createSignal(false);
	const [deleting, setDeleting] = createSignal(false);
	async function save() {
		if (!text().trim()) {
			toast.error('请先粘贴 YouTube Cookie 内容');
			return;
		}
		setSaving(true);
		try {
			await api.saveYoutubeCookie({ content: text() });
			status.refresh();
			setText('');
			toast.success('YouTube Cookie 保存成功');
		} catch (e) {
			report('保存 YouTube Cookie 失败', e);
		} finally {
			setSaving(false);
		}
	}
	async function remove() {
		setDeleting(true);
		try {
			await api.deleteYoutubeCookie();
			status.refresh();
			setText('');
			toast.success('YouTube Cookie 已删除');
		} catch (e) {
			report('删除 YouTube Cookie 失败', e);
		} finally {
			setDeleting(false);
		}
	}
	return (
		<div class="space-y-4">
			<div class="space-y-1">
				<div class="text-base font-semibold">YouTube Cookie</div>
				<p class="text-sm text-muted-foreground">
					直接粘贴 `cookies.txt` 内容后保存，可读取已订阅频道并下载需要登录的视频。
				</p>
			</div>
			<div class="space-y-3">
				<textarea
					class="form-control min-h-56 font-mono font-normal"
					value={text()}
					placeholder={'# Netscape HTTP Cookie File\n.youtube.com\tTRUE\t/\tTRUE\t0\tSID\t...'}
					spellcheck={false}
					aria-label="YouTube Cookie 内容"
					onInput={(e) => setText(e.currentTarget.value)}
				/>
				<p class="hint">
					支持直接粘贴导出的 `cookies.txt` 内容。保存后不会在页面回显 Cookie 明文。
				</p>
			</div>
			<div class="rounded-lg border bg-card p-4">
				<div class="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
					<div class="space-y-1">
						<div class="font-medium">
							{status.data()?.cookieConfigured ? '已配置 Cookie' : '未配置 Cookie'}
						</div>
						<p class="text-xs break-all text-muted-foreground">
							{status.loading()
								? '加载中...'
								: status.error()
									? '加载 YouTube 状态失败'
									: status.data()?.cookiePath || '尚未保存 YouTube Cookie'}
						</p>
					</div>
					<div class="flex gap-3">
						<Button variant="outline" disabled={saving() || !text().trim()} onClick={save}>
							{saving() ? '保存中...' : '保存 Cookie'}
						</Button>
						<Button
							variant="destructive"
							disabled={deleting() || !status.data()?.cookieConfigured}
							onClick={remove}
						>
							{deleting() ? '删除中...' : '删除 Cookie'}
						</Button>
					</div>
				</div>
			</div>
		</div>
	);
}

export function Youtube(props: { form: SettingsForm }) {
	const f = props.form;
	const value = () => f.values().youtube;
	return (
		<>
			<div class={grid}>
				<Field
					form={f}
					path="youtube.channel_default_path"
					label="频道默认保存路径模板"
					value={value().channel_default_path}
					set={(v) => f.api.setFieldValue('youtube.channel_default_path', v)}
				/>
				<div class="space-y-2">
					<label class="label" for="youtube-video-format">
						YouTube 视频格式
					</label>
					<select
						id="youtube-video-format"
						class="form-control"
						value={value().video_format}
						onChange={(e) =>
							f.api.setFieldValue(
								'youtube.video_format',
								e.currentTarget.value as YoutubeVideoFormat
							)
						}
					>
						<option value="mp4">mp4</option>
						<option value="mkv">mkv</option>
						<option value="webm">webm</option>
					</select>
					<p class="hint">新提交的 YouTube 下载任务会优先输出为这里选定的容器格式。</p>
				</div>
			</div>
			<hr />
			<YoutubeCookie />
			<hr />
			<div class="space-y-4">
				<div class="space-y-1">
					<div class="label">YouTube 处理跳过选项</div>
					<p class="text-sm text-muted-foreground">这些选项仅影响 YouTube 下载链路</p>
				</div>
				<For each={skipOptions}>
					{([key, label]) => (
						<Flag
							id={`youtube-skip-${key}`}
							label={label}
							checked={value().skip_option[key]}
							set={(v) => f.api.setFieldValue(`youtube.skip_option.${key}`, v)}
						/>
					)}
				</For>
			</div>
		</>
	);
}

export function AutoUpload(props: { form: SettingsForm }) {
	const f = props.form;
	const value = () => f.values().auto_upload;
	const auth = () => value().openlist.auth;
	const tokenAuth = () => {
		const current = auth();
		return current.type === 'token' ? current : undefined;
	};
	const passwordAuth = () => {
		const current = auth();
		return current.type === 'password' ? current : undefined;
	};
	const setAuth = (next: OpenListAuth) => f.api.setFieldValue('auto_upload.openlist.auth', next);
	return (
		<>
			<div class="flex items-center justify-between gap-2 rounded-lg border p-4">
				<div class="space-y-1">
					<label class="label" for="auto-upload-enabled">
						启用自动上传
					</label>
					<p class="text-sm text-muted-foreground">
						分页视频或 YouTube 视频下载完成后，自动上传到 OpenList 目标目录。
					</p>
				</div>
				<Toggle
					id="auto-upload-enabled"
					checked={value().enabled}
					onChange={(v) => f.api.setFieldValue('auto_upload.enabled', v)}
				/>
			</div>
			<div class={grid}>
				<Field
					form={f}
					path="auto_upload.openlist.endpoint"
					label="OpenList 地址"
					placeholder="https://openlist.example.com"
					hint="不要以 / 结尾，例如 https://openlist.example.com"
					value={value().openlist.endpoint}
					set={(v) => f.api.setFieldValue('auto_upload.openlist.endpoint', v)}
				/>
				<Field
					form={f}
					path="auto_upload.openlist.remote_dir"
					label="OpenList 目标目录"
					placeholder="/BiliSync"
					hint="上传文件会保存到该目录下。"
					value={value().openlist.remote_dir}
					set={(v) => f.api.setFieldValue('auto_upload.openlist.remote_dir', v)}
				/>
			</div>
			<hr />
			<div class={grid}>
				<div class="space-y-2">
					<label class="label" for="openlist-auth-type">
						认证方式
					</label>
					<select
						id="openlist-auth-type"
						class="form-control"
						value={auth().type === 'password' ? 'password' : 'token'}
						onChange={(e) =>
							setAuth(
								e.currentTarget.value === 'password'
									? { type: 'password', username: '', password: '' }
									: { type: 'token', token: '' }
							)
						}
					>
						<option value="token">令牌</option>
						<option value="password">账号密码</option>
					</select>
				</div>
				<Show
					when={auth().type === 'password'}
					fallback={
						<Field
							form={f}
							path="auto_upload.openlist.auth.token"
							label="OpenList Token"
							placeholder="请输入 OpenList Token"
							secret
							value={tokenAuth()?.token ?? ''}
							set={(v) => setAuth({ type: 'token', token: v })}
						/>
					}
				>
					<div class="grid gap-4 lg:grid-cols-2">
						<Field
							form={f}
							path="auto_upload.openlist.auth.username"
							label="OpenList 用户名"
							placeholder="用户名"
							value={passwordAuth()?.username ?? ''}
							set={(v) =>
								setAuth({
									type: 'password',
									username: v,
									password: passwordAuth()?.password ?? ''
								})
							}
						/>
						<Field
							form={f}
							path="auto_upload.openlist.auth.password"
							label="OpenList 密码"
							placeholder="密码"
							secret
							value={passwordAuth()?.password ?? ''}
							set={(v) =>
								setAuth({
									type: 'password',
									username: passwordAuth()?.username ?? '',
									password: v
								})
							}
						/>
					</div>
				</Show>
			</div>
			<hr />
			<div class={grid}>
				<Field
					form={f}
					path="auto_upload.retry_attempts"
					label="失败重试次数"
					numeric
					value={value().retry_attempts}
					set={(v) => f.api.setFieldValue('auto_upload.retry_attempts', v)}
				/>
				<Field
					form={f}
					path="auto_upload.retry_delay_secs"
					label="重试间隔（秒）"
					numeric
					value={value().retry_delay_secs}
					set={(v) => f.api.setFieldValue('auto_upload.retry_delay_secs', v)}
				/>
			</div>
			<div class="flex items-center justify-between gap-2 rounded-lg border p-4">
				<div class="space-y-1">
					<label class="label" for="auto-upload-delete-local">
						上传成功后删除本地文件
					</label>
					<p class="text-sm text-muted-foreground">默认关闭。开启后仅删除已上传的视频文件。</p>
				</div>
				<Toggle
					id="auto-upload-delete-local"
					checked={value().delete_local_after_upload}
					onChange={(v) => f.api.setFieldValue('auto_upload.delete_local_after_upload', v)}
				/>
			</div>
		</>
	);
}
