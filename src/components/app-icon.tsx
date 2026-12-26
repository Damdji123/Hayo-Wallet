import React from 'react';
import { StyleProp, View, ViewStyle } from 'react-native';
import Svg, {
  Circle,
  ClipPath,
  Defs,
  G,
  Line,
  Path,
  Polyline,
  Rect,
} from 'react-native-svg';

export type AppIconName =
  | 'lock'
  | 'shield'
  | 'key'
  | 'eye'
  | 'eye-off'
  | 'cloud'
  | 'bell'
  | 'user'
  | 'users'
  | 'user-plus'
  | 'home'
  | 'receipt'
  | 'settlement'
  | 'banknote'
  | 'wallet-plus'
  | 'wallet'
  | 'cart'
  | 'car'
  | 'plane'
  | 'heart'
  | 'google'
  | 'facebook'
  | 'search'
  | 'globe'
  | 'megaphone'
  | 'external-link'
  | 'x'
  | 'flag-gb'
  | 'flag-fr';

export interface AppIconProps {
  name: AppIconName;
  size?: number;
  color?: string;
  strokeWidth?: number;
  style?: StyleProp<ViewStyle>;
}

const DEFAULT_ICON_COLORS: Partial<Record<AppIconName, string>> = {
  lock: '#5B4DFF',
  shield: '#10B981',
  key: '#5B4DFF',
  eye: '#475569',
  'eye-off': '#64748B',
  cloud: '#0EA5E9',
  bell: '#F59E0B',
  user: '#5B4DFF',
  users: '#5B4DFF',
  'user-plus': '#0EA5E9',
  home: '#5B4DFF',
  receipt: '#F97316',
  settlement: '#7C3AED',
  banknote: '#10B981',
  'wallet-plus': '#10B981',
  wallet: '#5B4DFF',
  cart: '#EC4899',
  car: '#0284C7',
  plane: '#6366F1',
  heart: '#EF4444',
  search: '#64748B',
  globe: '#5B4DFF',
  megaphone: '#5B4DFF',
  'external-link': '#5B4DFF',
  x: '#64748B',
};

export function AppIcon({
  name,
  size = 20,
  color,
  strokeWidth = 2,
  style,
}: AppIconProps) {
  const stroke = color ?? DEFAULT_ICON_COLORS[name] ?? '#334155';

  const renderSvg = () => {
    switch (name) {
      case 'lock':
        return (
          <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
            <Rect
              x="4"
              y="11"
              width="16"
              height="10"
              rx="2.5"
              stroke={stroke}
              strokeWidth={strokeWidth}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <Path
              d="M8 11V7a4 4 0 0 1 8 0v4"
              stroke={stroke}
              strokeWidth={strokeWidth}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <Circle cx="12" cy="16" r="1.25" fill={stroke} />
          </Svg>
        );

      case 'shield':
        return (
          <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
            <Path
              d="M12 2.5L4.5 5.8v5.5c0 4.9 3.2 9.4 7.5 10.7 4.3-1.3 7.5-5.8 7.5-10.7V5.8L12 2.5z"
              stroke={stroke}
              strokeWidth={strokeWidth}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <Polyline
              points="9 12.2 11.1 14.3 15.2 10.2"
              stroke={stroke}
              strokeWidth={strokeWidth}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </Svg>
        );

      case 'key':
        return (
          <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
            <Circle
              cx="8.5"
              cy="15.5"
              r="4"
              stroke={stroke}
              strokeWidth={strokeWidth}
            />
            <Path
              d="M11.5 12.5L20 4"
              stroke={stroke}
              strokeWidth={strokeWidth}
              strokeLinecap="round"
            />
            <Path
              d="M17.5 6.5L20 9"
              stroke={stroke}
              strokeWidth={strokeWidth}
              strokeLinecap="round"
            />
            <Path
              d="M14.5 9.5L16.5 11.5"
              stroke={stroke}
              strokeWidth={strokeWidth}
              strokeLinecap="round"
            />
          </Svg>
        );

      case 'eye':
        return (
          <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
            <Path
              d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"
              stroke={stroke}
              strokeWidth={strokeWidth}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <Circle
              cx="12"
              cy="12"
              r="3"
              stroke={stroke}
              strokeWidth={strokeWidth}
            />
          </Svg>
        );

      case 'eye-off':
        return (
          <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
            <Path
              d="M10.6 5.6A9.7 9.7 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a16.8 16.8 0 0 1-3.1 4.1"
              stroke={stroke}
              strokeWidth={strokeWidth}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <Path
              d="M14.1 14.1a3 3 0 0 1-4.2-4.2"
              stroke={stroke}
              strokeWidth={strokeWidth}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <Path
              d="M6.4 7.4A16.5 16.5 0 0 0 2.5 12s3.5 6.5 9.5 6.5c1.5 0 2.8-.3 4-.9"
              stroke={stroke}
              strokeWidth={strokeWidth}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <Line
              x1="3"
              y1="3"
              x2="21"
              y2="21"
              stroke={stroke}
              strokeWidth={strokeWidth}
              strokeLinecap="round"
            />
          </Svg>
        );

      case 'cloud':
        return (
          <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
            <Path
              d="M17.5 19H7a4.5 4.5 0 0 1-.4-8.98A6 6 0 0 1 18.2 8.5a4 4 0 0 1-.7 10.5z"
              stroke={stroke}
              strokeWidth={strokeWidth}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </Svg>
        );

      case 'bell':
        return (
          <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
            <Path
              d="M18 8a6 6 0 1 0-12 0c0 7-3 8.5-3 8.5h18s-3-1.5-3-8.5"
              stroke={stroke}
              strokeWidth={strokeWidth}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <Path
              d="M10.3 20a2 2 0 0 0 3.4 0"
              stroke={stroke}
              strokeWidth={strokeWidth}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </Svg>
        );

      case 'user':
        return (
          <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
            <Circle
              cx="12"
              cy="8"
              r="4"
              stroke={stroke}
              strokeWidth={strokeWidth}
            />
            <Path
              d="M4.5 20a7.5 7.5 0 0 1 15 0"
              stroke={stroke}
              strokeWidth={strokeWidth}
              strokeLinecap="round"
            />
          </Svg>
        );

      case 'users':
        return (
          <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
            <Circle
              cx="9"
              cy="8"
              r="3.5"
              stroke={stroke}
              strokeWidth={strokeWidth}
            />
            <Path
              d="M3 19.5a6 6 0 0 1 12 0"
              stroke={stroke}
              strokeWidth={strokeWidth}
              strokeLinecap="round"
            />
            <Path
              d="M15.5 5.3a3 3 0 0 1 0 5.6"
              stroke={stroke}
              strokeWidth={strokeWidth}
              strokeLinecap="round"
            />
            <Path
              d="M17.5 14.5a5 5 0 0 1 3.5 5"
              stroke={stroke}
              strokeWidth={strokeWidth}
              strokeLinecap="round"
            />
          </Svg>
        );

      case 'user-plus':
        return (
          <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
            <Circle
              cx="9.5"
              cy="8"
              r="3.5"
              stroke={stroke}
              strokeWidth={strokeWidth}
            />
            <Path
              d="M3 19.5a6.5 6.5 0 0 1 13 0"
              stroke={stroke}
              strokeWidth={strokeWidth}
              strokeLinecap="round"
            />
            <Line
              x1="19"
              y1="8"
              x2="19"
              y2="14"
              stroke={stroke}
              strokeWidth={strokeWidth}
              strokeLinecap="round"
            />
            <Line
              x1="16"
              y1="11"
              x2="22"
              y2="11"
              stroke={stroke}
              strokeWidth={strokeWidth}
              strokeLinecap="round"
            />
          </Svg>
        );

      case 'home':
        return (
          <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
            <Path
              d="M3 10.5L12 3l9 7.5"
              stroke={stroke}
              strokeWidth={strokeWidth}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <Path
              d="M5.5 9.5V20a1 1 0 0 0 1 1h11a1 1 0 0 0 1-1V9.5"
              stroke={stroke}
              strokeWidth={strokeWidth}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <Path
              d="M9.5 21v-6.5h5V21"
              stroke={stroke}
              strokeWidth={strokeWidth}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </Svg>
        );

      case 'receipt':
        return (
          <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
            <Path
              d="M5 3v18l2.5-1.5L10 21l2-1.5L14 21l2.5-1.5L19 21V3l-2.5 1.5L14 3l-2 1.5L10 3 7.5 4.5 5 3z"
              stroke={stroke}
              strokeWidth={strokeWidth}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <Line
              x1="8.5"
              y1="9"
              x2="15.5"
              y2="9"
              stroke={stroke}
              strokeWidth={strokeWidth}
              strokeLinecap="round"
            />
            <Line
              x1="8.5"
              y1="13"
              x2="13.5"
              y2="13"
              stroke={stroke}
              strokeWidth={strokeWidth}
              strokeLinecap="round"
            />
          </Svg>
        );

      case 'settlement':
        return (
          <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
            <Polyline
              points="16 3 20 7 16 11"
              stroke={stroke}
              strokeWidth={strokeWidth}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <Line
              x1="4"
              y1="7"
              x2="20"
              y2="7"
              stroke={stroke}
              strokeWidth={strokeWidth}
              strokeLinecap="round"
            />
            <Polyline
              points="8 13 4 17 8 21"
              stroke={stroke}
              strokeWidth={strokeWidth}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <Line
              x1="20"
              y1="17"
              x2="4"
              y2="17"
              stroke={stroke}
              strokeWidth={strokeWidth}
              strokeLinecap="round"
            />
          </Svg>
        );

      case 'banknote':
        return (
          <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
            <Rect
              x="2.5"
              y="6"
              width="19"
              height="12"
              rx="2"
              stroke={stroke}
              strokeWidth={strokeWidth}
            />
            <Circle
              cx="12"
              cy="12"
              r="2.5"
              stroke={stroke}
              strokeWidth={strokeWidth}
            />
            <Line
              x1="6"
              y1="12"
              x2="6.01"
              y2="12"
              stroke={stroke}
              strokeWidth={strokeWidth + 0.5}
              strokeLinecap="round"
            />
            <Line
              x1="18"
              y1="12"
              x2="18.01"
              y2="12"
              stroke={stroke}
              strokeWidth={strokeWidth + 0.5}
              strokeLinecap="round"
            />
          </Svg>
        );

      case 'wallet-plus':
        return (
          <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
            <Path
              d="M19 9V7a2 2 0 0 0-2-2H5.5A2.5 2.5 0 0 0 3 7.5v9A2.5 2.5 0 0 0 5.5 19H14"
              stroke={stroke}
              strokeWidth={strokeWidth}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <Path
              d="M3 7.5A1.5 1.5 0 0 1 4.5 6H17"
              stroke={stroke}
              strokeWidth={strokeWidth}
              strokeLinecap="round"
            />
            <Line
              x1="18.5"
              y1="13"
              x2="18.5"
              y2="19"
              stroke={stroke}
              strokeWidth={strokeWidth}
              strokeLinecap="round"
            />
            <Line
              x1="15.5"
              y1="16"
              x2="21.5"
              y2="16"
              stroke={stroke}
              strokeWidth={strokeWidth}
              strokeLinecap="round"
            />
          </Svg>
        );

      case 'wallet':
        return (
          <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
            <Rect
              x="3"
              y="6"
              width="18"
              height="13"
              rx="2.5"
              stroke={stroke}
              strokeWidth={strokeWidth}
            />
            <Path
              d="M16 11.5h5v3h-5a1.5 1.5 0 0 1 0-3z"
              stroke={stroke}
              strokeWidth={strokeWidth}
              strokeLinejoin="round"
            />
          </Svg>
        );

      case 'cart':
        return (
          <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
            <Path
              d="M3 4h2.5l2.1 10.5a1.5 1.5 0 0 0 1.5 1.2h8.6a1.5 1.5 0 0 0 1.45-1.15L21 7.5H6.2"
              stroke={stroke}
              strokeWidth={strokeWidth}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <Circle cx="9.5" cy="19.5" r="1.5" fill={stroke} />
            <Circle cx="17.5" cy="19.5" r="1.5" fill={stroke} />
          </Svg>
        );

      case 'car':
        return (
          <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
            <Path
              d="M5 11l1.7-4.5A2 2 0 0 1 8.55 5.2h6.9a2 2 0 0 1 1.85 1.3L19 11"
              stroke={stroke}
              strokeWidth={strokeWidth}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <Rect
              x="3"
              y="11"
              width="18"
              height="6"
              rx="2"
              stroke={stroke}
              strokeWidth={strokeWidth}
            />
            <Circle cx="7" cy="17.5" r="1.5" fill={stroke} />
            <Circle cx="17" cy="17.5" r="1.5" fill={stroke} />
          </Svg>
        );

      case 'plane':
        return (
          <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
            <Path
              d="M21 3L14.5 21l-3-7-7-3L21 3z"
              stroke={stroke}
              strokeWidth={strokeWidth}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <Line
              x1="11.5"
              y1="14"
              x2="21"
              y2="3"
              stroke={stroke}
              strokeWidth={strokeWidth}
              strokeLinecap="round"
            />
          </Svg>
        );

      case 'heart':
        return (
          <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
            <Path
              d="M12 20.5S4 15.2 4 9.5A4.5 4.5 0 0 1 12 6.8 4.5 4.5 0 0 1 20 9.5c0 5.7-8 11-8 11z"
              stroke={stroke}
              strokeWidth={strokeWidth}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </Svg>
        );

      case 'search':
        return (
          <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
            <Circle
              cx="11"
              cy="11"
              r="7"
              stroke={stroke}
              strokeWidth={strokeWidth}
            />
            <Line
              x1="16.2"
              y1="16.2"
              x2="21"
              y2="21"
              stroke={stroke}
              strokeWidth={strokeWidth}
              strokeLinecap="round"
            />
          </Svg>
        );

      case 'globe':
        return (
          <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
            <Circle
              cx="12"
              cy="12"
              r="9"
              stroke={stroke}
              strokeWidth={strokeWidth}
            />
            <Path
              d="M3.5 9h17M3.5 15h17"
              stroke={stroke}
              strokeWidth={strokeWidth}
              strokeLinecap="round"
            />
            <Path
              d="M12 3a13.5 13.5 0 0 1 0 18 13.5 13.5 0 0 1 0-18z"
              stroke={stroke}
              strokeWidth={strokeWidth}
            />
          </Svg>
        );

      case 'google':
        return (
          <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
            <Path
              d="M21.8 12.23c0-.72-.06-1.41-.18-2.07H12v3.92h5.5a4.7 4.7 0 0 1-2.04 3.08v2.56h3.3c1.93-1.78 3.04-4.4 3.04-7.49z"
              fill="#4285F4"
            />
            <Path
              d="M12 22c2.76 0 5.07-.91 6.76-2.48l-3.3-2.56c-.91.61-2.08.97-3.46.97-2.66 0-4.91-1.8-5.72-4.21H2.87v2.64A10 10 0 0 0 12 22z"
              fill="#34A853"
            />
            <Path
              d="M6.28 13.72A6.01 6.01 0 0 1 5.97 12c0-.6.11-1.18.31-1.72V7.64H2.87A10 10 0 0 0 2 12c0 1.61.39 3.14 1.07 4.36l3.21-2.64z"
              fill="#FBBC05"
            />
            <Path
              d="M12 6.07c1.5 0 2.84.52 3.9 1.53l2.93-2.93C17.06 3.02 14.75 2 12 2a10 10 0 0 0-9.13 5.64l3.41 2.64c.81-2.41 3.06-4.21 5.72-4.21z"
              fill="#EA4335"
            />
          </Svg>
        );

      case 'facebook':
        return (
          <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
            <Circle cx="12" cy="12" r="10" fill="#1877F2" />
            <Path
              d="M15.4 12.8l.45-2.9h-2.8V8c0-.8.39-1.58 1.64-1.58H16V3.95s-1.15-.2-2.25-.2c-2.3 0-3.8 1.39-3.8 3.9v2.25H7.4v2.9h2.55V20c.51.08 1.04.12 1.58.12.54 0 1.07-.04 1.58-.12v-7.2h2.29z"
              fill="#FFFFFF"
            />
          </Svg>
        );

      case 'megaphone':
        return (
          <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
            <Path
              d="M3 11v2a1 1 0 0 0 1 1h2.6l5.4 3.6a1 1 0 0 0 1.55-.83V7.23a1 1 0 0 0-1.55-.83L6.6 10H4a1 1 0 0 0-1 1z"
              stroke={stroke}
              strokeWidth={strokeWidth}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <Path
              d="M17.5 8.5a5 5 0 0 1 0 7M20 6a8.5 8.5 0 0 1 0 12"
              stroke={stroke}
              strokeWidth={strokeWidth}
              strokeLinecap="round"
            />
          </Svg>
        );

      case 'external-link':
        return (
          <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
            <Path
              d="M15 3h6v6M10 14L21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"
              stroke={stroke}
              strokeWidth={strokeWidth}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </Svg>
        );

      case 'x':
        return (
          <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
            <Line
              x1="6"
              y1="6"
              x2="18"
              y2="18"
              stroke={stroke}
              strokeWidth={strokeWidth}
              strokeLinecap="round"
            />
            <Line
              x1="18"
              y1="6"
              x2="6"
              y2="18"
              stroke={stroke}
              strokeWidth={strokeWidth}
              strokeLinecap="round"
            />
          </Svg>
        );

      case 'flag-fr':
        return (
          <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
            <Defs>
              <ClipPath id="frClip">
                <Circle cx="12" cy="12" r="10" />
              </ClipPath>
            </Defs>
            <G clipPath="url(#frClip)">
              <Rect x="2" y="2" width="6.7" height="20" fill="#002395" />
              <Rect x="8.7" y="2" width="6.6" height="20" fill="#FFFFFF" />
              <Rect x="15.3" y="2" width="6.7" height="20" fill="#ED2939" />
            </G>
            <Circle cx="12" cy="12" r="10" stroke="#E2E8F0" strokeWidth="0.8" />
          </Svg>
        );

      case 'flag-gb':
        return (
          <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
            <Defs>
              <ClipPath id="gbClip">
                <Circle cx="12" cy="12" r="10" />
              </ClipPath>
            </Defs>
            <G clipPath="url(#gbClip)">
              <Rect x="2" y="2" width="20" height="20" fill="#012169" />
              <Path d="M2 2L22 22M22 2L2 22" stroke="#FFFFFF" strokeWidth="3.6" />
              <Path d="M2 2L22 22M22 2L2 22" stroke="#C8102E" strokeWidth="1.6" />
              <Path d="M12 2V22M2 12H22" stroke="#FFFFFF" strokeWidth="5.2" />
              <Path d="M12 2V22M2 12H22" stroke="#C8102E" strokeWidth="3" />
            </G>
            <Circle cx="12" cy="12" r="10" stroke="#E2E8F0" strokeWidth="0.8" />
          </Svg>
        );
    }
  };

  if (style) {
    return (
      <View style={[{ alignItems: 'center', justifyContent: 'center' }, style]}>
        {renderSvg()}
      </View>
    );
  }
  return renderSvg();
}
