import ClockIcon from '@lucide/solid/icons/clock';
import PlayIcon from '@lucide/solid/icons/play';
import VideoIcon from '@lucide/solid/icons/video';
import FolderIcon from '@lucide/solid/icons/folder';
import HeartIcon from '@lucide/solid/icons/heart';
import UserIcon from '@lucide/solid/icons/user';

import type { SourceType } from '~/lib/sources';
const icons: Record<string, typeof HeartIcon> = {
	favorite: HeartIcon,
	collection: FolderIcon,
	submission: UserIcon,
	watch_later: ClockIcon,
	youtube: PlayIcon,
	bilibili: VideoIcon
};
// type 除 B 站视频源外也可能是平台名（youtube/bilibili）或后端 source_type，未知时用文件夹图标
export function SourceIcon(props: { type: SourceType | string; class?: string }) {
	const Icon = icons[props.type] ?? FolderIcon;
	return <Icon class={props.class} />;
}
