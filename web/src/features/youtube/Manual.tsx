import { createSignal } from 'solid-js';
import { toast } from 'solid-sonner';
import { api } from '~/api';
import { report } from '~/api/client';
import { Button, Card, CardContent, Input } from '~/components/ui/controls';

export default function Manual() {
	const [url, setUrl] = createSignal('');
	const [path, setPath] = createSignal('');
	const [submitting, setSubmitting] = createSignal(false);
	async function submit() {
		if (!url().trim()) {
			toast.error('请先输入 YouTube 链接');
			return;
		}
		setSubmitting(true);
		try {
			const result = await api.manualSubmitYoutube({
				url: url().trim(),
				path: path().trim() || null
			});
			toast.success('YouTube 链接已提交', {
				description: result.queued
					? '链接已经进入后台处理队列，页面不再等待解析完成。'
					: '链接已提交，后台处理中。'
			});
			setUrl('');
			setPath('');
		} catch (e) {
			report('提交失败', e);
		} finally {
			setSubmitting(false);
		}
	}
	return (
		<div class="space-y-6">
			<Card>
				<CardContent class="space-y-6">
					<div class="space-y-2">
						<h2 class="text-xl font-semibold">手动提交 YouTube 链接</h2>
						<p class="text-sm text-muted-foreground">
							支持频道链接、播放列表链接和单个视频链接。提交后会立即返回，解析与入库会在后台继续处理。
						</p>
					</div>
					<div class="space-y-5">
						<div class="space-y-2">
							<label class="label" for="youtube-manual-url">
								YouTube 链接
							</label>
							<Input
								id="youtube-manual-url"
								value={url()}
								disabled={submitting()}
								placeholder="https://www.youtube.com/playlist?list=... / https://www.youtube.com/@channel / https://youtu.be/..."
								onInput={(e) => setUrl(e.currentTarget.value)}
							/>
						</div>
						<div class="space-y-2">
							<label class="label" for="youtube-manual-path">
								保存路径（可选）
							</label>
							<Input
								id="youtube-manual-path"
								value={path()}
								disabled={submitting()}
								placeholder="留空时，频道/播放列表使用默认模板，单视频在容器中默认保存到 /download"
								onInput={(e) => setPath(e.currentTarget.value)}
							/>
							<p class="hint">如果提交的是单个视频并且你想自定义目录，这里请填写绝对路径。</p>
						</div>
					</div>
					<div class="flex justify-end">
						<Button disabled={submitting() || !url().trim()} onClick={submit}>
							{submitting() ? '提交中...' : '提交链接'}
						</Button>
					</div>
				</CardContent>
			</Card>
			<Card>
				<CardContent class="space-y-3">
					<h3 class="font-semibold">处理规则</h3>
					<div class="space-y-2 text-sm text-muted-foreground">
						<p>频道链接：后台解析完成后自动加入 YouTube 视频源。</p>
						<p>播放列表链接：后台解析完成后自动加入 YouTube 视频源。</p>
						<p>
							单视频链接：后台解析完成后自动创建一条 YouTube 手动下载任务，不影响现有 B 站流程。
						</p>
					</div>
				</CardContent>
			</Card>
		</div>
	);
}
