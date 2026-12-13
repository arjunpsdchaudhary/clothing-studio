import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState
} from "react";
import type {
  ButtonHTMLAttributes,
  CSSProperties,
  InputHTMLAttributes,
  KeyboardEvent as ReactKeyboardEvent,
  ReactNode,
  SelectHTMLAttributes
} from "react";
import { EditorIcon, type EditorIconName } from "./icons";
import {
  EDITOR_COLORS,
  EDITOR_CONTROL,
  EDITOR_RADIUS,
  EDITOR_SPACE,
  EDITOR_TYPE
} from "./tokens";

/* -------------------------------------------------------------------------- */
/* Buttons                                                                    */
/* -------------------------------------------------------------------------- */

export type EditorButtonVariant =
  | "ghost"
  | "outline"
  | "primary"
  | "soft"
  | "danger";

export interface EditorButtonProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "style"> {
  readonly variant?: EditorButtonVariant | undefined;
  readonly icon?: EditorIconName | undefined;
  readonly iconSize?: number | undefined;
  readonly label?: string | undefined;
  /** Square icon-only button; the accessible name comes from `aria-label`. */
  readonly iconOnly?: boolean | undefined;
  readonly compact?: boolean | undefined;
  readonly active?: boolean | undefined;
  readonly style?: CSSProperties | undefined;
  readonly children?: ReactNode;
}

export function EditorButton({
  variant = "ghost",
  icon,
  iconSize,
  label,
  iconOnly = false,
  compact = false,
  active,
  style,
  className,
  children,
  type = "button",
  ...rest
}: EditorButtonProps) {
  const iconSizeResolved = iconSize ?? (compact ? 16 : 18);

  return (
    <button
      type={type}
      className={`cs-btn${className ? ` ${className}` : ""}`}
      data-variant={variant}
      data-active={active === true ? "true" : undefined}
      style={{
        minWidth: iconOnly ? EDITOR_CONTROL.touchHeight : undefined,
        height: compact ? EDITOR_CONTROL.compactHeight : EDITOR_CONTROL.touchHeight,
        padding: iconOnly ? 0 : compact ? "0 10px" : "0 14px",
        fontSize: compact ? EDITOR_TYPE.caption : EDITOR_TYPE.control,
        fontWeight: 500,
        letterSpacing: "0.01em",
        ...style
      }}
      {...rest}
    >
      {icon ? (
        <EditorIcon name={icon} size={iconSizeResolved} title={undefined} />
      ) : null}
      {children}
      {label && !iconOnly ? <span>{label}</span> : null}
    </button>
  );
}

/* -------------------------------------------------------------------------- */
/* Tooltip                                                                    */
/* -------------------------------------------------------------------------- */

interface TooltipState {
  readonly label: string;
  readonly x: number;
  readonly y: number;
}

/**
 * Lightweight tooltip shown after a short hover delay. Falls back gracefully
 * to the native `title` attribute semantics via `aria-label` on the trigger.
 */
export function useTooltip() {
  const [tooltip, setTooltip] = useState<TooltipState | undefined>(undefined);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clear = useCallback((): void => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setTooltip(undefined);
  }, []);

  useEffect(() => clear, [clear]);

  const show = useCallback(
    (element: HTMLElement, label: string): void => {
      if (timerRef.current !== null) {
        clearTimeout(timerRef.current);
      }

      timerRef.current = setTimeout(() => {
        const rect = element.getBoundingClientRect();
        setTooltip({ label, x: rect.right + 10, y: rect.top + rect.height / 2 });
      }, 380);
    },
    []
  );

  const props = useCallback(
    (label: string) => ({
      onMouseEnter: (event: { currentTarget: HTMLElement }) =>
        show(event.currentTarget, label),
      onMouseLeave: clear,
      onFocus: (event: { currentTarget: HTMLElement }) =>
        show(event.currentTarget, label),
      onBlur: clear
    }),
    [clear, show]
  );

  const node =
    tooltip === undefined ? null : (
      <div
        className="cs-tooltip cs-anim-fade"
        style={{
          left: tooltip.x,
          top: tooltip.y,
          transform: "translateY(-50%)"
        }}
        role="presentation"
      >
        {tooltip.label}
      </div>
    );

  return { tooltipProps: props, tooltipNode: node };
}

/* -------------------------------------------------------------------------- */
/* Form fields                                                                */
/* -------------------------------------------------------------------------- */

export interface EditorFieldProps {
  readonly label: string;
  readonly children: ReactNode;
  readonly htmlFor?: string | undefined;
  readonly hint?: string | undefined;
  readonly style?: CSSProperties | undefined;
}

export function EditorField({ label, children, htmlFor, hint, style }: EditorFieldProps) {
  const id = useId();
  const fieldId = htmlFor ?? id;

  return (
    <div style={{ display: "grid", gap: 4, minWidth: 0, ...style }}>
      <label
        htmlFor={fieldId}
        style={{
          fontSize: EDITOR_TYPE.micro,
          fontWeight: 600,
          letterSpacing: "0.02em",
          textTransform: "uppercase",
          color: EDITOR_COLORS.textMuted
        }}
      >
        {label}
      </label>
      {children}
      {hint ? (
        <p
          style={{
            margin: 0,
            fontSize: EDITOR_TYPE.micro,
            lineHeight: 1.4,
            color: EDITOR_COLORS.textMuted
          }}
        >
          {hint}
        </p>
      ) : null}
    </div>
  );
}

const inputBaseStyle: CSSProperties = {
  width: "100%",
  minWidth: 0,
  height: EDITOR_CONTROL.regularHeight,
  padding: "0 10px",
  border: `1px solid ${EDITOR_COLORS.border}`,
  borderRadius: EDITOR_RADIUS.md,
  background: EDITOR_COLORS.surface,
  color: EDITOR_COLORS.text,
  fontSize: EDITOR_TYPE.control
};

export function EditorInput({
  style,
  ...rest
}: Omit<InputHTMLAttributes<HTMLInputElement>, "style"> & {
  readonly style?: CSSProperties | undefined;
}) {
  return <input {...rest} style={{ ...inputBaseStyle, ...style }} />;
}

export interface EditorSelectProps
  extends Omit<SelectHTMLAttributes<HTMLSelectElement>, "style"> {
  readonly style?: CSSProperties | undefined;
}

export function EditorSelect({ style, children, ...rest }: EditorSelectProps) {
  return (
    <select {...rest} style={{ ...inputBaseStyle, paddingRight: 6, ...style }}>
      {children}
    </select>
  );
}

/* -------------------------------------------------------------------------- */
/* Segmented control                                                          */
/* -------------------------------------------------------------------------- */

export interface SegmentedOption<T extends string> {
  readonly value: T;
  readonly label: string;
  readonly icon?: EditorIconName | undefined;
}

export interface SegmentedControlProps<T extends string> {
  readonly options: readonly SegmentedOption<T>[];
  readonly value: T;
  readonly onChange: (value: T) => void;
  readonly ariaLabel: string;
  readonly disabled?: boolean | undefined;
  readonly fullWidth?: boolean | undefined;
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  disabled = false,
  fullWidth = true
}: SegmentedControlProps<T>) {
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      style={{
        display: fullWidth ? "grid" : "inline-flex",
        gridTemplateColumns: fullWidth
          ? `repeat(${options.length}, minmax(0, 1fr))`
          : undefined,
        gap: 2,
        padding: 2,
        background: EDITOR_COLORS.surfaceMuted,
        border: `1px solid ${EDITOR_COLORS.border}`,
        borderRadius: EDITOR_RADIUS.md,
        width: fullWidth ? "100%" : "auto"
      }}
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          className="cs-seg-btn"
          aria-pressed={option.value === value}
          aria-label={option.icon && !option.label ? option.label : undefined}
          disabled={disabled}
          onClick={() => onChange(option.value)}
          style={{
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 6,
            height: 28,
            minWidth: 0,
            padding: option.icon ? "0 6px" : "0 8px",
            fontSize: EDITOR_TYPE.caption,
            fontWeight: 500,
            opacity: disabled ? 0.5 : 1,
            cursor: disabled ? "not-allowed" : "pointer"
          }}
        >
          {option.icon ? <EditorIcon name={option.icon} size={15} /> : null}
          {option.label ? <span>{option.label}</span> : null}
        </button>
      ))}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Panel heading context                                                     */
/* -------------------------------------------------------------------------- */

const SheetContentContext = createContext(false);

/**
 * Marks descendants as rendered inside a sheet that already shows the panel
 * title, so panels suppress their own duplicate heading.
 */
export function PanelHeadingSuppressor({
  children
}: {
  readonly children: ReactNode;
}) {
  return (
    <SheetContentContext.Provider value={true}>
      {children}
    </SheetContentContext.Provider>
  );
}

/* -------------------------------------------------------------------------- */
/* Panel section                                                              */
/* -------------------------------------------------------------------------- */

export interface InspectorSectionProps {
  readonly title: string;
  readonly children: ReactNode;
  readonly action?: ReactNode | undefined;
  readonly description?: string | undefined;
  readonly collapsible?: boolean | undefined;
  readonly defaultOpen?: boolean | undefined;
}

export function InspectorSection({
  title,
  children,
  action,
  description,
  collapsible = true,
  defaultOpen = true
}: InspectorSectionProps) {
  const [open, setOpen] = useState(defaultOpen);
  const contentId = useId();

  return (
    <section
      style={{
        borderBottom: `1px solid ${EDITOR_COLORS.divider}`,
        padding: `${EDITOR_SPACE.sm}px ${EDITOR_SPACE.lg}px ${EDITOR_SPACE.md}px`
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: EDITOR_SPACE.sm,
          minHeight: 32
        }}
      >
        {collapsible ? (
          <button
            type="button"
            aria-expanded={open}
            aria-controls={contentId}
            onClick={() => setOpen((previous) => !previous)}
            style={{
              appearance: "none",
              border: 0,
              background: "transparent",
              padding: 0,
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
              cursor: "pointer",
              color: EDITOR_COLORS.text,
              fontSize: EDITOR_TYPE.caption,
              fontWeight: 650,
              letterSpacing: "0.01em"
            }}
          >
            <EditorIcon
              name={open ? "chevron-down" : "chevron-up"}
              size={14}
              color={EDITOR_COLORS.textMuted}
            />
            {title}
          </button>
        ) : (
          <span
            style={{
              fontSize: EDITOR_TYPE.caption,
              fontWeight: 650,
              letterSpacing: "0.01em"
            }}
          >
            {title}
          </span>
        )}
        {action}
      </div>

      {open ? (
        <div id={contentId} style={{ display: "grid", gap: EDITOR_SPACE.sm }}>
          {description ? (
            <p
              style={{
                margin: 0,
                fontSize: EDITOR_TYPE.micro,
                lineHeight: 1.5,
                color: EDITOR_COLORS.textMuted
              }}
            >
              {description}
            </p>
          ) : null}
          {children}
        </div>
      ) : null}
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* Empty state & callout                                                      */
/* -------------------------------------------------------------------------- */

export interface EmptyStateProps {
  readonly icon?: EditorIconName | undefined;
  readonly title: string;
  readonly description?: string | undefined;
  readonly action?: ReactNode | undefined;
  readonly compact?: boolean | undefined;
}

export function EmptyState({ icon, title, description, action, compact }: EmptyStateProps) {
  return (
    <div
      style={{
        display: "grid",
        justifyItems: "center",
        gap: compact ? 6 : EDITOR_SPACE.sm,
        padding: compact ? `${EDITOR_SPACE.md}px ${EDITOR_SPACE.sm}px` : `${EDITOR_SPACE.xl}px ${EDITOR_SPACE.md}px`,
        border: `1px dashed ${EDITOR_COLORS.borderStrong}`,
        borderRadius: EDITOR_RADIUS.lg,
        background: EDITOR_COLORS.surfaceMuted,
        textAlign: "center"
      }}
    >
      {icon ? (
        <span
          aria-hidden="true"
          style={{
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            width: 32,
            height: 32,
            borderRadius: EDITOR_RADIUS.md,
            background: EDITOR_COLORS.surface,
            border: `1px solid ${EDITOR_COLORS.border}`,
            color: EDITOR_COLORS.textMuted
          }}
        >
          <EditorIcon name={icon} size={16} />
        </span>
      ) : null}
      <p
        style={{
          margin: 0,
          fontSize: EDITOR_TYPE.caption,
          fontWeight: 600,
          color: EDITOR_COLORS.textSecondary
        }}
      >
        {title}
      </p>
      {description ? (
        <p
          style={{
            margin: 0,
            maxWidth: 240,
            fontSize: EDITOR_TYPE.micro,
            lineHeight: 1.5,
            color: EDITOR_COLORS.textMuted
          }}
        >
          {description}
        </p>
      ) : null}
      {action}
    </div>
  );
}

export interface CalloutProps {
  readonly tone?: "info" | "warning" | "danger" | "success" | "neutral" | undefined;
  readonly title?: string | undefined;
  readonly children: ReactNode;
  readonly icon?: EditorIconName | undefined;
}

export function Callout({ tone = "info", title, children, icon }: CalloutProps) {
  const palette = {
    info: {
      background: EDITOR_COLORS.accentSoft,
      border: EDITOR_COLORS.accentBorder,
      color: "#1e40af",
      icon: "info" as EditorIconName
    },
    neutral: {
      background: EDITOR_COLORS.surfaceMuted,
      border: EDITOR_COLORS.border,
      color: EDITOR_COLORS.textSecondary,
      icon: "info" as EditorIconName
    },
    warning: {
      background: EDITOR_COLORS.warningSoft,
      border: EDITOR_COLORS.warningBorder,
      color: "#92400e",
      icon: "alert" as EditorIconName
    },
    danger: {
      background: EDITOR_COLORS.dangerSoft,
      border: EDITOR_COLORS.dangerBorder,
      color: "#991b1b",
      icon: "alert" as EditorIconName
    },
    success: {
      background: EDITOR_COLORS.successSoft,
      border: EDITOR_COLORS.successBorder,
      color: "#166534",
      icon: "check" as EditorIconName
    }
  }[tone];

  return (
    <div
      role={tone === "danger" || tone === "warning" ? "alert" : undefined}
      style={{
        display: "flex",
        gap: EDITOR_SPACE.sm,
        alignItems: "flex-start",
        padding: "10px 12px",
        borderRadius: EDITOR_RADIUS.md,
        border: `1px solid ${palette.border}`,
        background: palette.background,
        color: palette.color,
        fontSize: EDITOR_TYPE.caption,
        lineHeight: 1.5
      }}
    >
      <EditorIcon
        name={icon ?? palette.icon}
        size={15}
        style={{ marginTop: 1 }}
      />
      <div style={{ display: "grid", gap: 2, minWidth: 0 }}>
        {title ? (
          <span style={{ fontWeight: 650 }}>{title}</span>
        ) : null}
        <div>{children}</div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Dialog / sheet                                                             */
/* -------------------------------------------------------------------------- */

export interface EditorSheetProps {
  readonly open: boolean;
  readonly onClose: () => void;
  readonly title: string;
  readonly description?: string | undefined;
  readonly children: ReactNode;
  readonly footer?: ReactNode | undefined;
  readonly side?: "left" | "right" | "bottom" | undefined;
  readonly widthPx?: number | undefined;
  readonly labelledBy?: string | undefined;
}

/**
 * Modal surface used by the responsive layouts for the resource panel and the
 * inspector. Focus is trapped while open, Escape closes, and focus returns to
 * the triggering element.
 */
export function EditorSheet({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  side = "right",
  widthPx = 360
}: EditorSheetProps) {
  const contentRef = useRef<HTMLDivElement | null>(null);
  const titleId = useId();
  const descriptionId = useId();
  const previousFocusRef = useRef<Element | null>(null);

  useEffect(() => {
    if (!open) {
      return;
    }

    previousFocusRef.current = document.activeElement;
    const container = contentRef.current;
    const focusable = container?.querySelector<HTMLElement>(
      'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
    );
    focusable?.focus({ preventScroll: true });

    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === "Escape") {
        event.stopPropagation();
        onClose();
        return;
      }

      if (event.key !== "Tab" || !container) {
        return;
      }

      const nodes = Array.from(
        container.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )
      ).filter((node) => node.offsetParent !== null || node === document.activeElement);

      if (nodes.length === 0) {
        return;
      }

      const first = nodes[0];
      const last = nodes[nodes.length - 1];
      if (!first || !last) {
        return;
      }

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", handleKeyDown, true);

    return () => {
      document.removeEventListener("keydown", handleKeyDown, true);
      const previous = previousFocusRef.current;
      if (previous instanceof HTMLElement) {
        previous.focus({ preventScroll: true });
      }
    };
  }, [onClose, open]);

  if (!open) {
    return null;
  }

  const isBottom = side === "bottom";

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 50,
        display: "flex",
        alignItems: isBottom ? "flex-end" : side === "left" ? "stretch" : "stretch",
        justifyContent: isBottom ? "center" : side === "left" ? "flex-start" : "flex-end"
      }}
    >
      <button
        type="button"
        aria-label="Close panel"
        onClick={onClose}
        className="cs-anim-fade"
        style={{
          position: "absolute",
          inset: 0,
          border: 0,
          padding: 0,
          background: "rgba(15, 23, 42, 0.34)",
          cursor: "pointer"
        }}
      />
      <div
        ref={contentRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descriptionId : undefined}
        className={isBottom ? "cs-anim-sheet" : "cs-anim-panel"}
        style={{
          position: "relative",
          display: "flex",
          flexDirection: "column",
          width: isBottom ? "100%" : `min(${widthPx}px, 46vw)`,
          maxWidth: isBottom ? 640 : 420,
          maxHeight: isBottom ? "82dvh" : "100dvh",
          background: EDITOR_COLORS.surface,
          borderTopLeftRadius: isBottom ? EDITOR_RADIUS.xl : 0,
          borderTopRightRadius: isBottom ? EDITOR_RADIUS.xl : 0,
          boxShadow: "0 12px 40px rgb(15 23 42 / 24%)"
        }}
      >
        <header
          style={{
            display: "flex",
            alignItems: "flex-start",
            justifyContent: "space-between",
            gap: EDITOR_SPACE.sm,
            padding: `${EDITOR_SPACE.md}px ${EDITOR_SPACE.lg}px`,
            borderBottom: `1px solid ${EDITOR_COLORS.divider}`
          }}
        >
          <div style={{ display: "grid", gap: 2, minWidth: 0 }}>
            <h2
              id={titleId}
              style={{
                margin: 0,
                fontSize: EDITOR_TYPE.panelTitle,
                fontWeight: 650,
                letterSpacing: "-0.01em"
              }}
            >
              {title}
            </h2>
            {description ? (
              <p
                id={descriptionId}
                style={{
                  margin: 0,
                  fontSize: EDITOR_TYPE.micro,
                  color: EDITOR_COLORS.textMuted,
                  lineHeight: 1.45
                }}
              >
                {description}
              </p>
            ) : null}
          </div>
          <EditorButton
            icon="close"
            iconOnly
            compact
            aria-label="Close"
            onClick={onClose}
          />
        </header>

        <div
          className="cs-scroll"
          style={{
            flex: "1 1 auto",
            minHeight: 0,
            overflowY: "auto",
            overscrollBehavior: "contain"
          }}
        >
          {children}
        </div>

        {footer ? (
          <footer
            style={{
              display: "flex",
              justifyContent: "flex-end",
              gap: EDITOR_SPACE.sm,
              padding: `${EDITOR_SPACE.md}px ${EDITOR_SPACE.lg}px`,
              borderTop: `1px solid ${EDITOR_COLORS.divider}`,
              background: EDITOR_COLORS.surfaceMuted
            }}
          >
            {footer}
          </footer>
        ) : null}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Layout helpers                                                             */
/* -------------------------------------------------------------------------- */

export interface PanelHeadingProps {
  readonly title: string;
  readonly description?: string | undefined;
  readonly action?: ReactNode | undefined;
}

export function PanelHeading({ title, description, action }: PanelHeadingProps) {
  const insideSheet = useContext(SheetContentContext);

  if (insideSheet && action === undefined) {
    return null;
  }

  return (
    <div
      style={{
        display: "flex",
        alignItems: "flex-start",
        justifyContent: "space-between",
        gap: EDITOR_SPACE.sm,
        padding: `${EDITOR_SPACE.lg}px ${EDITOR_SPACE.lg}px 0`
      }}
    >
      <div style={{ display: "grid", gap: 2, minWidth: 0 }}>
        <h2
          style={{
            margin: 0,
            fontSize: EDITOR_TYPE.panelTitle,
            fontWeight: 650,
            letterSpacing: "-0.01em"
          }}
        >
          {title}
        </h2>
        {description ? (
          <p
            style={{
              margin: 0,
              fontSize: EDITOR_TYPE.micro,
              lineHeight: 1.45,
              color: EDITOR_COLORS.textMuted
            }}
          >
            {description}
          </p>
        ) : null}
      </div>
      {action}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Popover menu                                                               */
/* -------------------------------------------------------------------------- */

interface PopoverContextValue {
  readonly close: () => void;
}

const PopoverContext = createContext<PopoverContextValue | undefined>(undefined);

export interface EditorPopoverProps {
  readonly trigger: (props: {
    readonly onClick: () => void;
    readonly "aria-expanded": boolean;
    readonly "aria-haspopup": "menu";
  }) => ReactNode;
  readonly children: ReactNode;
  readonly align?: "left" | "right" | undefined;
  readonly widthPx?: number | undefined;
  readonly ariaLabel: string;
}

export function EditorPopover({
  trigger,
  children,
  align = "right",
  widthPx = 240,
  ariaLabel
}: EditorPopoverProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);

  const close = useCallback(() => setOpen(false), []);

  useLayoutEffect(() => {
    if (!open) {
      return;
    }

    const handlePointerDown = (event: PointerEvent): void => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === "Escape") {
        setOpen(false);
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  return (
    <div ref={rootRef} style={{ position: "relative", display: "inline-flex" }}>
      {trigger({
        onClick: () => setOpen((previous) => !previous),
        "aria-expanded": open,
        "aria-haspopup": "menu"
      })}
      {open ? (
        <div
          role="menu"
          aria-label={ariaLabel}
          className="cs-anim-fade"
          style={{
            position: "absolute",
            top: "calc(100% + 6px)",
            [align]: 0,
            zIndex: 40,
            width: widthPx,
            padding: 4,
            background: EDITOR_COLORS.surface,
            border: `1px solid ${EDITOR_COLORS.border}`,
            borderRadius: EDITOR_RADIUS.lg,
            boxShadow: "0 10px 32px rgb(15 23 42 / 16%)"
          }}
        >
          <PopoverContext.Provider value={{ close }}>
            {children}
          </PopoverContext.Provider>
        </div>
      ) : null}
    </div>
  );
}

export function usePopoverClose(): () => void {
  const context = useContext(PopoverContext);
  return context?.close ?? (() => undefined);
}

export interface MenuItemProps {
  readonly onSelect: () => void;
  readonly icon?: EditorIconName | undefined;
  readonly children: ReactNode;
  readonly shortcut?: string | undefined;
  readonly danger?: boolean | undefined;
  readonly disabled?: boolean | undefined;
}

export function MenuItem({
  onSelect,
  icon,
  children,
  shortcut,
  danger,
  disabled
}: MenuItemProps) {
  const close = usePopoverClose();

  const handleClick = (): void => {
    close();
    onSelect();
  };

  return (
    <button
      type="button"
      role="menuitem"
      disabled={disabled}
      onClick={handleClick}
      className="cs-row"
      style={{
        display: "flex",
        alignItems: "center",
        gap: 8,
        width: "100%",
        minHeight: 34,
        padding: "0 8px",
        fontSize: EDITOR_TYPE.caption,
        color: danger ? EDITOR_COLORS.danger : EDITOR_COLORS.text
      }}
    >
      {icon ? <EditorIcon name={icon} size={15} /> : null}
      <span style={{ flex: "1 1 auto" }}>{children}</span>
      {shortcut ? (
        <kbd
          style={{
            fontFamily: "inherit",
            fontSize: EDITOR_TYPE.micro,
            color: EDITOR_COLORS.textMuted,
            background: EDITOR_COLORS.surfaceMuted,
            border: `1px solid ${EDITOR_COLORS.border}`,
            borderRadius: 4,
            padding: "1px 5px"
          }}
        >
          {shortcut}
        </kbd>
      ) : null}
    </button>
  );
}

/** Handles roving arrow-key navigation for a vertical `role="menu"` list. */
export function handleMenuKeyDown(
  event: ReactKeyboardEvent<HTMLElement>
): void {
  const items = Array.from(
    event.currentTarget.querySelectorAll<HTMLButtonElement>(
      '[role="menuitem"]:not([disabled])'
    )
  );

  if (items.length === 0) {
    return;
  }

  const index = items.indexOf(document.activeElement as HTMLButtonElement);

  if (event.key === "ArrowDown") {
    event.preventDefault();
    items[(index + 1 + items.length) % items.length]?.focus();
  } else if (event.key === "ArrowUp") {
    event.preventDefault();
    items[(index - 1 + items.length) % items.length]?.focus();
  } else if (event.key === "Home") {
    event.preventDefault();
    items[0]?.focus();
  } else if (event.key === "End") {
    event.preventDefault();
    items[items.length - 1]?.focus();
  }
}
