// Every icon in the app comes from here, so they share one soft, thin line style.
// They take the same props as MUI icons (sx, style, fontSize, color).
// Plain = outline. Solid = switched on (liked, saved, rated). Tinted = current page or a highlight.
import { SvgIcon } from "@mui/material"
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  AudioLines,
  BadgeCheck,
  Bell,
  Bookmark,
  Calendar,
  Camera,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  Circle,
  CircleCheck,
  CircleUserRound,
  CircleX,
  Clock,
  Copy,
  Ellipsis,
  Eye,
  EyeOff,
  FileText,
  Flame,
  Hash,
  Heart,
  History,
  House,
  ImagePlus,
  Link,
  Lock,
  LogOut,
  MapPin,
  MessageCircle,
  Minus,
  Moon,
  Music,
  Pencil,
  Plus,
  Repeat2,
  RotateCcw,
  Search,
  Send,
  Settings,
  ShieldX,
  ShoppingBag,
  Star,
  Store,
  Sun,
  Trash2,
  TriangleAlert,
  Trophy,
  Truck,
  UserPlus,
  UserRound,
  Volume2,
  VolumeX,
  Wallet,
  X,
} from "lucide-react"
import "./icons.css"

const soft = (Icon, look = "") => function SoftIcon({ className = "", ...props }) {
  return <SvgIcon component={Icon} inheritViewBox strokeWidth={1.75} className={`softIcon ${look} ${className}`} {...props} />
}

export const ArrowDownIcon = soft(ArrowDown)
export const ArrowLeftIcon = soft(ArrowLeft)
export const ArrowUpIcon = soft(ArrowUp)
export const AudioLinesIcon = soft(AudioLines)
export const BadgeCheckIcon = soft(BadgeCheck)
export const BadgeCheckTintedIcon = soft(BadgeCheck, "tinted")
export const BellIcon = soft(Bell)
export const BellTintedIcon = soft(Bell, "tinted")
export const BookmarkIcon = soft(Bookmark)
export const BookmarkSolidIcon = soft(Bookmark, "solid")
export const CalendarIcon = soft(Calendar)
export const CameraIcon = soft(Camera)
export const CheckCheckIcon = soft(CheckCheck)
export const ChevronLeftIcon = soft(ChevronLeft)
export const ChevronRightIcon = soft(ChevronRight)
export const CircleCheckIcon = soft(CircleCheck)
export const CircleSolidIcon = soft(Circle, "solid")
export const CircleUserRoundTintedIcon = soft(CircleUserRound, "tinted")
export const CircleXIcon = soft(CircleX)
export const ClockIcon = soft(Clock)
export const CopyIcon = soft(Copy)
export const EllipsisIcon = soft(Ellipsis)
export const EyeIcon = soft(Eye)
export const EyeOffIcon = soft(EyeOff)
export const FileTextIcon = soft(FileText)
export const FlameIcon = soft(Flame)
export const HashIcon = soft(Hash)
export const HeartIcon = soft(Heart)
export const HeartSolidIcon = soft(Heart, "solid")
export const HistoryIcon = soft(History)
export const HouseIcon = soft(House)
export const HouseTintedIcon = soft(House, "tinted")
export const ImagePlusIcon = soft(ImagePlus)
export const LinkIcon = soft(Link)
export const LockIcon = soft(Lock)
export const LogOutIcon = soft(LogOut)
export const MapPinIcon = soft(MapPin)
export const MessageCircleIcon = soft(MessageCircle)
export const MessageCircleTintedIcon = soft(MessageCircle, "tinted")
export const MinusIcon = soft(Minus)
export const MoonIcon = soft(Moon)
export const MusicIcon = soft(Music)
export const PencilIcon = soft(Pencil)
export const PlusIcon = soft(Plus)
export const Repeat2Icon = soft(Repeat2)
export const RotateCcwIcon = soft(RotateCcw)
export const SearchIcon = soft(Search)
export const SendIcon = soft(Send)
export const SettingsIcon = soft(Settings)
export const ShieldXIcon = soft(ShieldX)
export const ShoppingBagIcon = soft(ShoppingBag)
export const StarIcon = soft(Star)
export const StarSolidIcon = soft(Star, "solid")
export const StoreIcon = soft(Store)
export const StoreTintedIcon = soft(Store, "tinted")
export const SunIcon = soft(Sun)
export const Trash2Icon = soft(Trash2)
export const TriangleAlertIcon = soft(TriangleAlert)
export const TrophyIcon = soft(Trophy)
export const TruckIcon = soft(Truck)
export const UserPlusIcon = soft(UserPlus)
export const UserRoundIcon = soft(UserRound)
export const UserRoundTintedIcon = soft(UserRound, "tinted")
export const Volume2Icon = soft(Volume2)
export const VolumeXIcon = soft(VolumeX)
export const WalletIcon = soft(Wallet)
export const XIcon = soft(X)
