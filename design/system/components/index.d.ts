import type * as React from 'react';

export type Phase = 'understand' | 'explore' | 'train' | 'apply';

/** The hornlab mark (half flask, half bell) with the live wordmark. */
export interface LogoProps {
  /** Mark height in px; the wordmark scales with it. Default 40. Minimum 20. */
  size?: number;
  /** color on light grounds, inverse on surface-inverse, mono for one-ink use. */
  variant?: 'color' | 'inverse' | 'mono';
  /** Show the "hornlab" wordmark next to the mark. Default true. */
  wordmark?: boolean;
  className?: string;
  style?: React.CSSProperties;
}
export declare function Logo(props: LogoProps): React.ReactElement;

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  /** primary = clay, once per view. secondary = outlined. quiet = text-only. */
  variant?: 'primary' | 'secondary' | 'quiet';
  size?: 's' | 'm' | 'l';
  /** Trailing icon. arrow for navigation, play for starting a video. */
  icon?: 'arrow' | 'play';
  /** Renders an <a> instead of a <button>. */
  href?: string;
  children?: React.ReactNode;
}
export declare function Button(props: ButtonProps): React.ReactElement;

export interface PhaseTagProps {
  phase: Phase;
  /** en (default) or de label. */
  lang?: 'en' | 'de';
  /** Transparent with a hairline, for busy grounds. */
  outline?: boolean;
  className?: string;
}
export declare function PhaseTag(props: PhaseTagProps): React.ReactElement;

export interface PhaseNavProps {
  current: Phase;
  done?: Phase[];
  onChange?: (phase: Phase) => void;
  lang?: 'en' | 'de';
  /** Accessible name of the list. Default "Phasen dieser Lektion". */
  label?: string;
  className?: string;
}
export declare function PhaseNav(props: PhaseNavProps): React.ReactElement;

export interface LessonCardProps {
  /** Lesson number as shown, e.g. "02.1". Video 0 is "00". */
  number: string;
  title: string;
  phase?: Phase;
  /** mm:ss, e.g. "3:40". */
  duration?: string;
  status?: 'open' | 'new' | 'done' | 'locked';
  /** Thumbnail URL; without it the card shows the number on surface-sunken. */
  image?: string;
  /** Link to the lesson; ignored while locked. */
  href?: string;
  /** One sentence shown on locked cards: when it unlocks. */
  lockedHint?: string;
  lang?: 'en' | 'de';
  /** One or two sentences of description. */
  children?: React.ReactNode;
  className?: string;
}
export declare function LessonCard(props: LessonCardProps): React.ReactElement;

export interface FeelCueProps {
  /** Default "Spür-Moment". */
  eyebrow?: string;
  /** The instruction: what to feel, in one or two sentences. */
  children: React.ReactNode;
  /** Optional action, usually a quiet Button linking to the exercise video. */
  action?: React.ReactNode;
  className?: string;
}
export declare function FeelCue(props: FeelCueProps): React.ReactElement;

export interface PathStep { id?: string; number?: string; label: string; status: 'done' | 'current' | 'locked' }
export interface PathProgressProps {
  steps: PathStep[];
  /** Accessible name. Default "Lernpfad". */
  label?: string;
  className?: string;
}
export declare function PathProgress(props: PathProgressProps): React.ReactElement;

export interface AudienceCardProps {
  /** clay, brass or air; use each once in a row of three. */
  tone?: 'clay' | 'brass' | 'air';
  eyebrow?: string;
  title: string;
  /** One or two sentences: the situation of this audience. */
  children?: React.ReactNode;
  /** Link text, e.g. "Dein Weg". */
  cta?: string;
  href?: string;
  className?: string;
}
export declare function AudienceCard(props: AudienceCardProps): React.ReactElement;

declare global {
  interface Window {
    HornLab: { Logo: typeof Logo; Button: typeof Button; PhaseTag: typeof PhaseTag; PhaseNav: typeof PhaseNav; LessonCard: typeof LessonCard; FeelCue: typeof FeelCue; PathProgress: typeof PathProgress; AudienceCard: typeof AudienceCard };
  }
}
