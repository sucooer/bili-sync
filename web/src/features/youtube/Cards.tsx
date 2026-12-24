import { createSignal, For, onSettled, Show } from 'solid-js';
import { toast } from 'solid-sonner';
import Check from '@lucide/solid/icons/check';
import ListVideo from '@lucide/solid/icons/list-video';
import Plus from '@lucide/solid/icons/plus';
import Video from '@lucide/solid/icons/video';
import { api } from '~/api';
import { report } from '~/api/client';
import type { YoutubePlaylist, YoutubeSubscription } from '~/api/types';
import { absolutePath } from '~/lib/path';
import { cn } from '~/lib/utils';
import { Badge, Button, Card, CardContent, CardHeader, Input } from '~/components/ui/controls';
import { Modal } from '~/components/ui/overlays';

// 频道与播放列表共用的“添加到视频源”抽屉：打开时拉取默认保存路径，可改后确认
function AddDialog(props: {
	title: string;
	description: string;
	name: string;
	lines?: string[];
	hint: string;
	confirm: string;
	busyLabel: string;
	success: string;
	add: (path: string) => Promise<unknown>;
	close: () => void;
	refresh: () => void;
}) {
	const [path, setPath] = createSignal('');
	const [pending, setPending] = createSignal(false);
	const [error, setError] = createSignal('');
	let edited = false;
	onSettled(() => {
		const controller = new AbortController();
		api.youtubeDefaultPath(props.name, controller.signal).then(
			(value) => {
				if (!controller.signal.aborted && !edited) setPath(value);
			},
			(err) => {
				if (!controller.signal.aborted) report('获取默认路径失败', err);
			}
		);
		return () => controller.abort();
	});
	async function submit() {
		const value = path().trim();
		if (!absolutePath(value)) {
			setError('请填写服务器上的绝对路径');
			return;
		}
		setPending(true);
		try {
			await props.add(value);
			toast.success(props.success, { description: `已添加「${props.name}」` });
			props.close();
			props.refresh();
		} catch (e) {
			report('添加失败', e);
		} finally {
			setPending(false);
		}
	}
	return (
		<Modal
			title={props.title}
			sheet="right"
			class="sm:max-w-md"
			busy={pending()}
			close={props.close}
			description={props.description}
		>
			<div class="flex-1 space-y-4 overflow-y-auto px-6">
				<div class="space-y-2 rounded-lg border bg-muted/30 p-4">
					<div class="text-sm font-medium">{props.name}</div>
					<For each={props.lines ?? []}>
						{(line) => <div class="text-xs break-all text-muted-foreground">{line}</div>}
					</For>
				</div>
				<div class="space-y-3">
					<label class="label" for="youtube-custom-path">
						本地保存路径 <span class="text-destructive">*</span>
					</label>
					<Input
						id="youtube-custom-path"
						placeholder="请输入保存路径"
						value={path()}
						disabled={pending()}
						onInput={(e) => {
							edited = true;
							setPath(e.currentTarget.value);
							setError('');
						}}
					/>
					<Show when={error()}>
						<p role="alert" class="text-xs text-destructive">
							{error()}
						</p>
					</Show>
					<p class="hint">{props.hint}</p>
				</div>
			</div>
			<div class="sheet-footer">
				<Button class="flex-1" variant="outline" disabled={pending()} onClick={props.close}>
					取消
				</Button>
				<Button class="flex-1" disabled={pending() || !path().trim()} onClick={submit}>
					{pending() ? props.busyLabel : props.confirm}
				</Button>
			</div>
		</Modal>
	);
}

function YoutubeCard(props: {
	name: string;
	url: string;
	thumbnail?: string | null;
	rounded: string;
	badge: string;
	added: boolean;
	lines?: string[];
	select: () => void;
	fallback: 'channel' | 'playlist';
}) {
	return (
		<Card class="h-full w-full max-w-[450px] border-border/50 transition-all hover:shadow-lg hover:shadow-primary/5">
			<CardHeader class="shrink-0">
				<div class="flex items-start gap-3">
					<div
						class={cn(
							'flex size-12 shrink-0 items-center justify-center overflow-hidden bg-accent/50',
							props.rounded
						)}
					>
						<Show
							when={props.thumbnail}
							fallback={
								props.fallback === 'channel' ? (
									<Video class="size-5 text-muted-foreground" />
								) : (
									<ListVideo class="size-5 text-muted-foreground" />
								)
							}
						>
							{(src) => (
								<img src={src()} alt={props.name} class="size-full object-cover" loading="lazy" />
							)}
						</Show>
					</div>
					<div class="min-w-0 flex-1 space-y-2">
						<div class="flex items-start justify-between gap-2">
							<div class="line-clamp-2 text-sm leading-relaxed font-medium" title={props.name}>
								{props.name}
							</div>
							<Badge variant="secondary" class="shrink-0 text-xs">
								{props.added ? '已添加' : props.badge}
							</Badge>
						</div>
						<For each={props.lines ?? []}>
							{(line) => <p class="line-clamp-1 text-xs text-muted-foreground">{line}</p>}
						</For>
						<p class="line-clamp-2 text-xs break-all text-muted-foreground">{props.url}</p>
					</div>
				</div>
			</CardHeader>
			<CardContent class="flex flex-1 items-end justify-end">
				<Button
					size="sm"
					variant="outline"
					class="text-xs"
					disabled={props.added}
					onClick={props.select}
				>
					{props.added ? (
						<>
							<Check class="size-3" />
							已添加
						</>
					) : (
						<>
							<Plus class="size-3" />
							添加到视频源
						</>
					)}
				</Button>
			</CardContent>
		</Card>
	);
}

export function ChannelCard(props: { item: YoutubeSubscription; refresh: () => void }) {
	const [open, setOpen] = createSignal(false);
	const item = props.item;
	return (
		<>
			<YoutubeCard
				name={item.name}
				url={item.url}
				thumbnail={item.thumbnail}
				rounded="rounded-full"
				badge="YouTube"
				added={item.subscribed}
				fallback="channel"
				select={() => setOpen(true)}
			/>
			<Show when={open()}>
				<AddDialog
					title="订阅 YouTube 频道"
					description={`为频道「${item.name}」设置本地保存路径。`}
					name={item.name}
					lines={[item.url]}
					hint="下载时会在这个路径下按视频标题生成目录和文件。"
					confirm="确认订阅"
					busyLabel="订阅中..."
					success="YouTube 频道订阅成功"
					add={(path) =>
						api.addYoutubeChannel({
							channelId: item.channelId,
							name: item.name,
							url: item.url,
							thumbnail: item.thumbnail ?? null,
							path
						})
					}
					close={() => setOpen(false)}
					refresh={props.refresh}
				/>
			</Show>
		</>
	);
}

export function PlaylistCard(props: { item: YoutubePlaylist; refresh: () => void }) {
	const [open, setOpen] = createSignal(false);
	const item = props.item;
	const lines = [
		...(item.ownerName ? [`创建者：${item.ownerName}`] : []),
		...(item.videoCount ? [`视频数：${item.videoCount}`] : [])
	];
	return (
		<>
			<YoutubeCard
				name={item.name}
				url={item.url}
				thumbnail={item.thumbnail}
				rounded="rounded-xl"
				badge="播放列表"
				added={item.added}
				lines={lines}
				fallback="playlist"
				select={() => setOpen(true)}
			/>
			<Show when={open()}>
				<AddDialog
					title="添加 YouTube 播放列表"
					description={`为播放列表「${item.name}」设置本地保存路径。`}
					name={item.name}
					lines={[
						...(item.ownerName ? [`创建者：${item.ownerName}`] : []),
						...(item.videoCount ? [`视频数量：${item.videoCount}`] : [])
					]}
					hint="播放列表中的视频会按当前 YouTube 下载规则保存到这个路径下。"
					confirm="添加到视频源"
					busyLabel="添加中..."
					success="YouTube 播放列表添加成功"
					add={(path) =>
						api.addYoutubePlaylist({
							playlistId: item.playlistId,
							name: item.name,
							url: item.url,
							thumbnail: item.thumbnail ?? null,
							path
						})
					}
					close={() => setOpen(false)}
					refresh={props.refresh}
				/>
			</Show>
		</>
	);
}
