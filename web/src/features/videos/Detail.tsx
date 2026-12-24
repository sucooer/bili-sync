import { useParams } from '@solidjs/router';
import { createSignal, createEffect, For, Show } from 'solid-js';
import Edit from '@lucide/solid/icons/square-pen';
import Reset from '@lucide/solid/icons/rotate-ccw';
import Clean from '@lucide/solid/icons/brush-cleaning';
import External from '@lucide/solid/icons/external-link';
import { api } from '~/api';
import { ApiError } from '~/api/client';
import { createRequest } from '~/lib/request';
import { Button } from '~/components/ui/controls';
import { LoadState } from '~/components/shared/LoadState';
import { VideoCard } from './VideoCard';
import { StatusEditor, ResetDialog } from './Operations';
import { applyReset, openExternal } from './model';
export default function Detail() {
	const params = useParams();
	// 监听路由参数变化
	// youtube-<id> 走 YouTube 任务接口，纯数字走 B 站视频接口
	const item = createRequest(
		() => params.id,
		async (id, signal) => {
			const youtube = id?.match(/^youtube-(\d+)$/);
			if (youtube) {
				const { video } = await api.youtubeTask(Number(youtube[1]), signal);
				return { youtube: video, data: undefined };
			}
			if (!id || !/^\d+$/.test(id)) throw new ApiError('无效的视频 ID', 400);
			return { youtube: undefined, data: await api.video(Number(id), signal) };
		}
	);
	createEffect(
		() => item.data()?.youtube?.name ?? item.data()?.data?.video.name,
		(name) => {
			document.title = `${name || '视频详情'} - Bili Sync`;
		}
	);
	return (
		<LoadState request={item}>
			<Show when={item.data()?.youtube} keyed>
				{(video) => (
					<>
						<div class="mb-4 flex flex-wrap items-center justify-between gap-3">
							<h2 class="text-xl font-semibold">视频信息</h2>
							<div class="flex flex-wrap gap-2 [&_svg]:mr-2">
								<Button
									variant="outline"
									size="sm"
									disabled={!video.external_url}
									onClick={() => openExternal(video)}
								>
									<External />在 YouTube 打开
								</Button>
							</div>
						</div>
						<div class="mb-4">
							<VideoCard video={video} />
						</div>
					</>
				)}
			</Show>
			<Show when={item.data()?.data} keyed>
				{(data) => {
					const [action, setAction] = createSignal<'edit' | 'reset' | 'clear' | null>(null);
					const close = () => setAction(null);
					// 更新本地数据
					return (
						<>
							{/* 视频信息区域 */}
							<div class="mb-4 flex flex-wrap items-center justify-between gap-3">
								<h2 class="text-xl font-semibold">视频信息</h2>
								<div class="flex flex-wrap gap-2 [&_svg]:mr-2">
									<Button size="sm" variant="outline" onClick={() => setAction('edit')}>
										<Edit />
										编辑状态
									</Button>
									<Button size="sm" variant="outline" onClick={() => setAction('reset')}>
										<Reset />
										重置
									</Button>
									<Button size="sm" variant="outline" onClick={() => setAction('clear')}>
										<Clean />
										清空重置
									</Button>
									<Button variant="outline" size="sm" onClick={() => openExternal(data.video)}>
										<External />在 B 站打开
									</Button>
								</div>
							</div>
							<div class="mb-4">
								<VideoCard video={data.video} />
							</div>
							<Show when={data.pages.length} fallback={<div class="empty">暂无分 P 数据</div>}>
								<div class="mb-4 flex items-center justify-between">
									<h2 class="text-xl font-semibold">分页列表</h2>
									<div class="text-sm text-muted-foreground">共 {data.pages.length} 个分页</div>
								</div>
								<div class="grid grid-cols-[repeat(auto-fill,minmax(min(100%,320px),1fr))] gap-4">
									<For each={data.pages}>{(p) => <VideoCard video={data.video} page={p} />}</For>
								</div>
							</Show>
							{/* 状态编辑器 */}
							{action() === 'edit' && (
								<StatusEditor
									close={close}
									target={{
										data,
										update: (next) => item.setData({ youtube: undefined, data: next })
									}}
								/>
							)}
							{(action() === 'reset' || action() === 'clear') && (
								<ResetDialog
									close={close}
									target={{
										video: data.video,
										clear: action() === 'clear',
										reset: (result) =>
											item.setData({ youtube: undefined, data: applyReset(data, result) }),
										cleared: (video) =>
											item.setData({ youtube: undefined, data: { video, pages: [] } })
									}}
								/>
							)}
						</>
					);
				}}
			</Show>
		</LoadState>
	);
}
