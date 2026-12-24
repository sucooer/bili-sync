import { createSignal, For, Show } from 'solid-js';
import { toast } from 'solid-sonner';
import Folder from '@lucide/solid/icons/folder';
import Edit from '@lucide/solid/icons/square-pen';
import Trash from '@lucide/solid/icons/trash';
import { api } from '~/api';
import { report } from '~/api/client';
import type { YoutubeSource } from '~/api/types';
import { createRequest } from '~/lib/request';
import { Badge, Button, Input, Toggle } from '~/components/ui/controls';
import { Confirm, Modal } from '~/components/ui/overlays';
import { LoadState } from '~/components/shared/LoadState';

const typeLabel = (source: YoutubeSource) =>
	source.sourceType === 'playlist' ? '播放列表' : '频道';

function EditDialog(props: { source: YoutubeSource; close: () => void; refresh: () => void }) {
	const [path, setPath] = createSignal(props.source.path);
	const [enabled, setEnabled] = createSignal(props.source.enabled);
	const [saving, setSaving] = createSignal(false);
	async function save() {
		setSaving(true);
		try {
			await api.updateYoutubeSource(props.source.id, { path: path(), enabled: enabled() });
			toast.success('保存成功');
			props.close();
			props.refresh();
		} catch (e) {
			report('保存失败', e);
		} finally {
			setSaving(false);
		}
	}
	return (
		<Modal title="编辑 YouTube 视频源" busy={saving()} close={props.close}>
			<div class="space-y-6">
				<div class="space-y-2">
					<label class="label" for="youtube-edit-path">
						下载路径
					</label>
					<Input
						id="youtube-edit-path"
						placeholder="请输入下载路径"
						value={path()}
						disabled={saving()}
						onInput={(e) => setPath(e.currentTarget.value)}
					/>
				</div>
				<div class="flex items-center gap-2">
					<Toggle id="youtube-edit-enabled" checked={enabled()} onChange={setEnabled} />
					<label class="label" for="youtube-edit-enabled">
						启用此视频源
					</label>
				</div>
			</div>
			<div class="panel-footer">
				<Button variant="outline" disabled={saving()} onClick={props.close}>
					取消
				</Button>
				<Button disabled={saving()} onClick={save}>
					{saving() ? '保存中...' : '保存'}
				</Button>
			</div>
		</Modal>
	);
}

export default function Sources() {
	const list = createRequest(
		() => null,
		(_, signal) => api.youtubeSources(signal)
	);
	const [editing, setEditing] = createSignal<YoutubeSource>();
	const [removing, setRemoving] = createSignal<YoutubeSource>();
	const [busy, setBusy] = createSignal(false);
	async function remove(source: YoutubeSource) {
		setBusy(true);
		try {
			await api.removeYoutubeSource(source.id);
			toast.success('删除成功');
			setRemoving(undefined);
			list.refresh();
		} catch (e) {
			report('删除失败', e);
		} finally {
			setBusy(false);
		}
	}
	return (
		<LoadState request={list}>
			<Show
				when={list.data()?.sources.length}
				fallback={
					<div class="space-y-2 py-12 text-center text-muted-foreground">
						<p>暂无 YouTube 视频源</p>
						<p class="text-sm">
							到“订阅频道”“我的播放列表”或“手动提交链接”页面添加后，会显示在这里。
						</p>
					</div>
				}
			>
				<div class="overflow-x-auto">
					<table class="w-full caption-bottom text-sm whitespace-nowrap [&_td]:p-2 [&_th]:h-10 [&_th]:px-2 [&_th]:text-left [&_th]:font-medium">
						<thead>
							<tr class="border-b">
								<th class="w-[12%]">类型</th>
								<th class="w-[24%]">名称</th>
								<th class="w-[31%]">下载路径</th>
								<th class="w-[15%]">最近同步</th>
								<th class="w-[8%]">状态</th>
								<th class="w-[10%] text-right">操作</th>
							</tr>
						</thead>
						<tbody>
							<For each={list.data()?.sources ?? []}>
								{(source) => (
									<tr class="border-b">
										<td>
											<Badge variant="secondary">{typeLabel(source)}</Badge>
										</td>
										<td class="whitespace-normal">
											<div class="space-y-1">
												<div class="font-medium">{source.name}</div>
												<div class="text-xs break-all text-muted-foreground">{source.url}</div>
											</div>
										</td>
										<td>
											<div class="flex w-fit items-center gap-2 rounded-md bg-secondary px-2.5 py-1.5">
												<Folder class="size-3.5 shrink-0 text-foreground/70" />
												<span class="font-mono text-xs font-medium text-foreground/70 select-text">
													{source.path}
												</span>
											</div>
										</td>
										<td>{source.latestPublishedAt || '-'}</td>
										<td>{source.enabled ? '已启用' : '已禁用'}</td>
										<td>
											<div class="flex justify-end gap-2">
												<Button
													size="sm"
													variant="outline"
													aria-label={`编辑 ${source.name}`}
													onClick={() => setEditing(source)}
												>
													<Edit class="size-3" />
												</Button>
												<Button
													size="sm"
													variant="outline"
													aria-label={`删除 ${source.name}`}
													onClick={() => setRemoving(source)}
												>
													<Trash class="size-3" />
												</Button>
											</div>
										</td>
									</tr>
								)}
							</For>
						</tbody>
					</table>
				</div>
			</Show>
			<Show when={editing()} keyed>
				{(source) => (
					<EditDialog source={source} close={() => setEditing(undefined)} refresh={list.refresh} />
				)}
			</Show>
			<Show when={removing()} keyed>
				{(source) => (
					<Confirm
						title={`删除${typeLabel(source)}`}
						action={busy() ? '删除中...' : '确认删除'}
						danger
						busy={busy()}
						close={() => setRemoving(undefined)}
						onConfirm={() => void remove(source)}
					>
						确定要删除{typeLabel(source)}「{source.name}」吗？
					</Confirm>
				)}
			</Show>
		</LoadState>
	);
}
