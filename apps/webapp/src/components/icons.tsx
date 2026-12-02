import type { IconBaseProps, IconType } from "react-icons";
import { FaDiscord } from "react-icons/fa";
import {
  LuArchive,
  LuArrowLeft,
  LuArrowLeftRight,
  LuArrowRight,
  LuCalendar,
  LuCamera,
  LuChartColumn,
  LuChartLine,
  LuCheck,
  LuChevronDown,
  LuChevronLeft,
  LuChevronRight,
  LuChevronUp,
  LuCircleAlert,
  LuClock,
  LuCloudUpload,
  LuCopy,
  LuDownload,
  LuEllipsisVertical,
  LuEqual,
  LuExternalLink,
  LuEye,
  LuFilter,
  LuHistory,
  LuInfo,
  LuList,
  LuLoaderCircle,
  LuLogOut,
  LuMenu,
  LuMinus,
  LuPencil,
  LuPlus,
  LuRefreshCw,
  LuRotateCcw,
  LuRotateCw,
  LuSearch,
  LuShield,
  LuSquarePen,
  LuTrash2,
  LuTriangleAlert,
  LuUnlink,
  LuUser,
  LuUsers,
  LuX,
} from "react-icons/lu";
import { ICON_SIZE, ICON_STROKE, type IconSizeName } from "../lib/tokens";

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

// Every icon in the panel comes from here: Lucide at one line weight, sized by role (tokens.ts).
// A size is a role name; a number only for the few one-off sizes (a portrait, the scanner's drop box).
export interface IconProps extends Omit<IconBaseProps, "size"> {
  size?: IconSizeName | number;
}

export type Icon = (props: IconProps) => React.JSX.Element;

const line =
  (Lucide: IconType): Icon =>
  ({ size = "button", ...props }) => (
    <Lucide strokeWidth={ICON_STROKE} size={typeof size === "number" ? size : ICON_SIZE[size]} {...props} />
  );

export const IconArchive = line(LuArchive);
export const IconBack = line(LuArrowLeft);
export const IconTransfer = line(LuArrowLeftRight);
export const IconArrowRight = line(LuArrowRight);
export const IconCalendar = line(LuCalendar);
export const IconCamera = line(LuCamera);
export const IconChartBar = line(LuChartColumn);
export const IconChartLine = line(LuChartLine);
export const IconCheck = line(LuCheck);
export const IconChevronDown = line(LuChevronDown);
export const IconChevronLeft = line(LuChevronLeft);
export const IconChevronRight = line(LuChevronRight);
export const IconChevronUp = line(LuChevronUp);
export const IconAlertCircle = line(LuCircleAlert);
export const IconClock = line(LuClock);
export const IconUpload = line(LuCloudUpload);
export const IconCopy = line(LuCopy);
export const IconDownload = line(LuDownload);
export const IconMore = line(LuEllipsisVertical);
export const IconEqual = line(LuEqual);
export const IconExternal = line(LuExternalLink);
export const IconEye = line(LuEye);
export const IconFilter = line(LuFilter);
export const IconHistory = line(LuHistory);
export const IconInfo = line(LuInfo);
export const IconList = line(LuList);
export const IconLoader = line(LuLoaderCircle);
export const IconLogOut = line(LuLogOut);
export const IconMenu = line(LuMenu);
export const IconMinus = line(LuMinus);
export const IconPencil = line(LuPencil);
export const IconPlus = line(LuPlus);
export const IconRefresh = line(LuRefreshCw);
export const IconUndo = line(LuRotateCcw);
export const IconRetry = line(LuRotateCw);
export const IconSearch = line(LuSearch);
export const IconShield = line(LuShield);
export const IconEdit = line(LuSquarePen);
export const IconTrash = line(LuTrash2);
export const IconWarning = line(LuTriangleAlert);
export const IconUnlink = line(LuUnlink);
export const IconUser = line(LuUser);
export const IconUsers = line(LuUsers);
export const IconClose = line(LuX);

// Discord's own mark is a brand mark, not a line icon: it stays filled
export const IconDiscord: Icon = ({ size = "nav", ...props }) => (
  <FaDiscord size={typeof size === "number" ? size : ICON_SIZE[size]} {...props} />
);
