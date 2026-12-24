import { createMemo, createSignal, For, Show } from 'solid-js';
import { api } from '~/api';
import { createRequest } from '~/lib/request';
import { SearchBar } from '~/components/shared/list';
import { LoadState } from '~/components/shared/LoadState';
import { ChannelCard } from './Cards';

export default function Channels() {
	const [query, setQuery] = createSignal('');
	const list = createRequest(
		() => null,
		(_, signal) => api.youtubeChannels(signal)
	);
	const filtered = createMemo(() =>
		(list.data()?.channels ?? []).filter((channel) =>
			channel.name.toLowerCase().includes(query().toLowerCase())
		)
	);
	return (
		<>
			<div class="mb-4 flex items-center justify-between">
				<SearchBar value={query()} placeholder="搜索 YouTube 频道.." search={setQuery} />
			</div>
			<LoadState request={list}>
				<Show
					when={filtered().length}
					fallback={
						<div class="space-y-2 py-12 text-center text-muted-foreground">
							<p>暂无 YouTube 频道数据</p>
							<p class="text-sm">请先在设置页粘贴并保存 YouTube Cookie</p>
						</div>
					}
				>
					<div class="grid grid-cols-[repeat(auto-fill,minmax(min(100%,320px),1fr))] justify-items-start gap-4">
						<For each={filtered()}>
							{(channel) => <ChannelCard item={channel} refresh={list.refresh} />}
						</For>
					</div>
				</Show>
			</LoadState>
		</>
	);
}
