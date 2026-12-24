import { createMemo, createSignal, For, Show } from 'solid-js';
import { api } from '~/api';
import { createRequest } from '~/lib/request';
import { SearchBar } from '~/components/shared/list';
import { LoadState } from '~/components/shared/LoadState';
import { PlaylistCard } from './Cards';

export default function Playlists() {
	const [query, setQuery] = createSignal('');
	const list = createRequest(
		() => null,
		(_, signal) => api.youtubePlaylists(signal)
	);
	const filtered = createMemo(() => {
		const keyword = query().toLowerCase();
		return (list.data()?.playlists ?? []).filter(
			(playlist) =>
				playlist.name.toLowerCase().includes(keyword) ||
				(playlist.ownerName ?? '').toLowerCase().includes(keyword)
		);
	});
	return (
		<>
			<div class="mb-4 flex items-center justify-between">
				<SearchBar value={query()} placeholder="搜索 YouTube 播放列表.." search={setQuery} />
			</div>
			<LoadState request={list}>
				<Show
					when={filtered().length}
					fallback={
						<div class="space-y-2 py-12 text-center text-muted-foreground">
							<p>暂无 YouTube 播放列表数据</p>
							<p class="text-sm">请先在设置页粘贴并保存有效的 YouTube Cookie</p>
						</div>
					}
				>
					<div class="grid grid-cols-[repeat(auto-fill,minmax(min(100%,320px),1fr))] justify-items-start gap-4">
						<For each={filtered()}>
							{(playlist) => <PlaylistCard item={playlist} refresh={list.refresh} />}
						</For>
					</div>
				</Show>
			</LoadState>
		</>
	);
}
