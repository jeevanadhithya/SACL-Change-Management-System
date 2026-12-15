import React, {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown } from 'lucide-react';

export interface SelectOptionItem {
  type: 'option';
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectGroupItem {
  type: 'group';
  label: string;
  options: SelectOptionItem[];
}

type ParsedNode = SelectOptionItem | SelectGroupItem;

export interface SelectChangeEvent {
  target: {
    value: string;
    name?: string;
  };
}

export interface SelectProps {
  id?: string;
  name?: string;
  value?: string;
  defaultValue?: string;
  onChange?: (event: SelectChangeEvent) => void;
  onValueChange?: (value: string) => void;
  disabled?: boolean;
  required?: boolean;
  'aria-label'?: string;
  'aria-labelledby'?: string;
  placeholder?: string;
  className?: string;
  menuClassName?: string;
  children?: React.ReactNode;
}

function extractText(node: React.ReactNode): string {
  if (node == null || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(extractText).join('');
  if (React.isValidElement<{ children?: React.ReactNode }>(node)) {
    return extractText(node.props.children);
  }
  return '';
}

function parseSelectChildren(children: React.ReactNode): ParsedNode[] {
  const result: ParsedNode[] = [];

  const visit = (nodes: React.ReactNode) => {
    React.Children.forEach(nodes, (child) => {
      if (!React.isValidElement(child)) return;

      if (child.type === React.Fragment) {
        visit((child.props as { children?: React.ReactNode }).children);
        return;
      }

      if (child.type === 'option') {
        const props = child.props as React.OptionHTMLAttributes<HTMLOptionElement>;
        const label = extractText(props.children).trim();
        const rawValue = props.value !== undefined ? String(props.value) : label;
        result.push({
          type: 'option',
          value: rawValue,
          label,
          disabled: Boolean(props.disabled),
        });
        return;
      }

      if (child.type === 'optgroup') {
        const props = child.props as React.OptgroupHTMLAttributes<HTMLOptGroupElement>;
        const groupOptions: SelectOptionItem[] = [];
        React.Children.forEach(props.children, (optChild) => {
          if (!React.isValidElement(optChild) || optChild.type !== 'option') return;
          const optProps = optChild.props as React.OptionHTMLAttributes<HTMLOptionElement>;
          const optLabel = extractText(optProps.children).trim();
          const optValue = optProps.value !== undefined ? String(optProps.value) : optLabel;
          groupOptions.push({
            type: 'option',
            value: optValue,
            label: optLabel,
            disabled: Boolean(props.disabled || optProps.disabled),
          });
        });
        if (groupOptions.length > 0) {
          result.push({
            type: 'group',
            label: props.label || '',
            options: groupOptions,
          });
        }
      }
    });
  };

  visit(children);
  return result;
}

interface MenuPosition {
  top?: number;
  bottom?: number;
  left: number;
  minWidth: number;
  maxWidth: number;
  maxHeight: number;
  placement: 'bottom' | 'top';
}

export function Select({
  id,
  name,
  value,
  defaultValue,
  onChange,
  onValueChange,
  disabled = false,
  required = false,
  'aria-label': ariaLabel,
  'aria-labelledby': ariaLabelledBy,
  placeholder = 'Select an option',
  className = '',
  menuClassName = '',
  children,
}: SelectProps) {
  const generatedId = useId();
  const listboxId = `${id || generatedId}-listbox`;

  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const optionRefs = useRef<Map<number, HTMLButtonElement>>(new Map());
  const typeaheadRef = useRef<{ buffer: string; timer: number | null }>({
    buffer: '',
    timer: null,
  });

  const isControlled = value !== undefined;
  const [internalValue, setInternalValue] = useState<string>(defaultValue ?? '');
  const currentValue = isControlled ? String(value ?? '') : internalValue;

  const [open, setOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState<number>(-1);
  const [position, setPosition] = useState<MenuPosition | null>(null);

  const parsedNodes = useMemo(() => parseSelectChildren(children), [children]);

  const flatOptions = useMemo(() => {
    const list: SelectOptionItem[] = [];
    for (const node of parsedNodes) {
      if (node.type === 'option') {
        list.push(node);
      } else {
        for (const opt of node.options) {
          list.push(opt);
        }
      }
    }
    return list;
  }, [parsedNodes]);

  const selectedOption = useMemo(
    () => flatOptions.find((opt) => opt.value === currentValue),
    [flatOptions, currentValue],
  );

  const computePosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const margin = 12;
    const gap = 6;

    const spaceBelow = vh - rect.bottom - margin - gap;
    const spaceAbove = rect.top - margin - gap;
    const openUpward = spaceBelow < 180 && spaceAbove > spaceBelow;

    const maxWidth = Math.min(440, vw - margin * 2);
    const minWidth = Math.min(Math.max(rect.width, 148), maxWidth);
    const measuredMenuWidth = menuRef.current?.offsetWidth ?? minWidth;
    const effectiveWidth = Math.min(Math.max(minWidth, measuredMenuWidth), maxWidth);

    let left = rect.left;
    if (left + effectiveWidth > vw - margin) {
      left = Math.max(margin, rect.right - effectiveWidth);
    }
    left = Math.max(margin, Math.min(left, vw - margin - effectiveWidth));

    const maxHeight = Math.max(
      120,
      Math.min(288, (openUpward ? spaceAbove : spaceBelow) - 4),
    );

    setPosition({
      top: openUpward ? undefined : rect.bottom + gap,
      bottom: openUpward ? vh - rect.top + gap : undefined,
      left,
      minWidth,
      maxWidth,
      maxHeight,
      placement: openUpward ? 'top' : 'bottom',
    });
  }, []);

  const findNextEnabledIndex = useCallback(
    (startIndex: number, direction: 1 | -1): number => {
      if (flatOptions.length === 0) return -1;
      let idx = startIndex;
      for (let step = 0; step < flatOptions.length; step++) {
        idx = (idx + direction + flatOptions.length) % flatOptions.length;
        if (!flatOptions[idx].disabled) return idx;
      }
      return -1;
    },
    [flatOptions],
  );

  const openMenu = useCallback(() => {
    if (disabled || flatOptions.length === 0) return;
    const currentIdx = flatOptions.findIndex(
      (opt) => opt.value === currentValue && !opt.disabled,
    );
    const initialIdx = currentIdx >= 0 ? currentIdx : findNextEnabledIndex(-1, 1);
    setHighlightedIndex(initialIdx);
    setOpen(true);
  }, [disabled, flatOptions, currentValue, findNextEnabledIndex]);

  const closeMenu = useCallback((returnFocus = false) => {
    setOpen(false);
    if (returnFocus) {
      requestAnimationFrame(() => triggerRef.current?.focus());
    }
  }, []);

  const selectValue = useCallback(
    (nextVal: string) => {
      if (!isControlled) {
        setInternalValue(nextVal);
      }
      if (nextVal !== currentValue) {
        onChange?.({ target: { value: nextVal, name } });
        onValueChange?.(nextVal);
      }
      closeMenu(true);
    },
    [isControlled, currentValue, onChange, onValueChange, name, closeMenu],
  );

  // Measure and clamp position when open
  useLayoutEffect(() => {
    if (!open) return;
    computePosition();
    const raf = requestAnimationFrame(computePosition);
    return () => cancelAnimationFrame(raf);
  }, [open, computePosition, flatOptions.length]);

  // Scroll highlighted option into view when opened or navigated
  useEffect(() => {
    if (!open || highlightedIndex < 0) return;
    const node = optionRefs.current.get(highlightedIndex);
    node?.scrollIntoView({ block: 'nearest' });
  }, [open, highlightedIndex]);

  // Outside click, Escape, scroll & resize listeners
  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (triggerRef.current?.contains(target) || menuRef.current?.contains(target)) {
        return;
      }
      closeMenu(false);
    };

    const handleScroll = (e: Event) => {
      const target = e.target as Node | null;
      if (target && menuRef.current?.contains(target)) return;
      const rect = triggerRef.current?.getBoundingClientRect();
      if (!rect || rect.bottom < 0 || rect.top > window.innerHeight) {
        closeMenu(false);
        return;
      }
      computePosition();
    };

    const handleResize = () => computePosition();

    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('scroll', handleScroll, true);
    window.addEventListener('resize', handleResize);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('scroll', handleScroll, true);
      window.removeEventListener('resize', handleResize);
    };
  }, [open, closeMenu, computePosition]);

  // Cleanup typeahead timer
  useEffect(() => {
    return () => {
      if (typeaheadRef.current.timer !== null) {
        window.clearTimeout(typeaheadRef.current.timer);
      }
    };
  }, []);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return;

    if (!open) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openMenu();
      }
      return;
    }

    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        setHighlightedIndex((prev) => findNextEnabledIndex(prev, 1));
        break;
      case 'ArrowUp':
        e.preventDefault();
        setHighlightedIndex((prev) => findNextEnabledIndex(prev, -1));
        break;
      case 'Home':
        e.preventDefault();
        setHighlightedIndex(findNextEnabledIndex(-1, 1));
        break;
      case 'End':
        e.preventDefault();
        setHighlightedIndex(findNextEnabledIndex(0, -1));
        break;
      case 'Enter':
      case ' ':
        e.preventDefault();
        if (highlightedIndex >= 0 && !flatOptions[highlightedIndex]?.disabled) {
          selectValue(flatOptions[highlightedIndex].value);
        } else {
          closeMenu(true);
        }
        break;
      case 'Escape':
        e.preventDefault();
        closeMenu(true);
        break;
      case 'Tab':
        closeMenu(false);
        break;
      default:
        if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
          const buf = (typeaheadRef.current.buffer + e.key).toLowerCase();
          typeaheadRef.current.buffer = buf;
          if (typeaheadRef.current.timer !== null) {
            window.clearTimeout(typeaheadRef.current.timer);
          }
          typeaheadRef.current.timer = window.setTimeout(() => {
            typeaheadRef.current.buffer = '';
          }, 550);
          const matchIdx = flatOptions.findIndex(
            (opt) => !opt.disabled && opt.label.toLowerCase().startsWith(buf),
          );
          if (matchIdx >= 0) {
            setHighlightedIndex(matchIdx);
          }
        }
        break;
    }
  };

  const displayLabel = selectedOption ? selectedOption.label : placeholder;
  const isPlaceholder = !selectedOption || (selectedOption.value === '' && flatOptions[0]?.value === '');

  let flatCursor = 0;

  return (
    <>
      {name && (
        <input
          type="hidden"
          name={name}
          value={currentValue}
          required={required}
          disabled={disabled}
        />
      )}
      <button
        ref={triggerRef}
        id={id}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listboxId}
        aria-label={ariaLabel}
        aria-labelledby={ariaLabelledBy}
        disabled={disabled}
        onClick={() => {
          if (open) closeMenu(false);
          else openMenu();
        }}
        onKeyDown={handleKeyDown}
        className={`app-select-trigger ${className} ${
          open ? 'app-select-trigger-open' : ''
        }`.trim()}
      >
        <span
          className={`truncate text-left flex-1 min-w-0 ${
            isPlaceholder && !selectedOption ? 'text-[#98A2B3] font-normal' : ''
          }`}
        >
          {displayLabel}
        </span>
        <ChevronDown
          className={`w-4 h-4 shrink-0 transition-transform duration-150 ${
            disabled ? 'text-[#98A2B3]' : open ? 'text-[#D97700] rotate-180' : 'text-[#667085]'
          }`}
          aria-hidden="true"
        />
      </button>

      {open &&
        position &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={menuRef}
            id={listboxId}
            role="listbox"
            aria-label={ariaLabel}
            style={{
              position: 'fixed',
              top: position.top,
              bottom: position.bottom,
              left: position.left,
              minWidth: position.minWidth,
              maxWidth: position.maxWidth,
              maxHeight: position.maxHeight,
            }}
            className={`z-[120] overflow-y-auto rounded-lg border border-[#D4D8E0] bg-white p-1.5 shadow-[0_12px_32px_-8px_rgba(16,24,40,0.16),0_4px_12px_-4px_rgba(16,24,40,0.06)] focus:outline-none ${menuClassName}`}
          >
            {parsedNodes.map((node, nodeIdx) => {
              if (node.type === 'group') {
                return (
                  <div
                    key={`group-${node.label}-${nodeIdx}`}
                    className={nodeIdx > 0 ? 'mt-1.5 pt-1.5 border-t border-[#EAECF0]' : ''}
                  >
                    {node.label && (
                      <div className="px-2.5 py-1 text-[10.5px] font-bold uppercase tracking-[0.07em] text-[#667085] select-none">
                        {node.label}
                      </div>
                    )}
                    <div className="space-y-0.5">
                      {node.options.map((opt) => {
                        const optIndex = flatCursor++;
                        const isSelected = opt.value === currentValue;
                        const isHighlighted = optIndex === highlightedIndex;
                        return (
                          <button
                            key={`${opt.value}-${optIndex}`}
                            ref={(el) => {
                              if (el) optionRefs.current.set(optIndex, el);
                              else optionRefs.current.delete(optIndex);
                            }}
                            type="button"
                            role="option"
                            aria-selected={isSelected}
                            disabled={opt.disabled}
                            onMouseEnter={() => !opt.disabled && setHighlightedIndex(optIndex)}
                            onMouseDown={(e) => {
                              e.preventDefault();
                              if (!opt.disabled) selectValue(opt.value);
                            }}
                            className={`w-full text-left px-2.5 py-2 rounded-md text-[13px] leading-5 flex items-center justify-between gap-2.5 transition-colors ${
                              opt.disabled
                                ? 'text-[#98A2B3] cursor-not-allowed opacity-60'
                                : isSelected
                                  ? isHighlighted
                                    ? 'bg-[#FFEDD5] text-[#9A3412] font-semibold cursor-pointer'
                                    : 'bg-[#FFF6EB] text-[#B45309] font-semibold cursor-pointer'
                                  : isHighlighted
                                    ? 'bg-[#F4F5F7] text-[#111318] font-medium cursor-pointer'
                                    : 'text-[#111318] font-normal hover:bg-[#F4F5F7] cursor-pointer'
                            }`}
                          >
                            <span className="break-words min-w-0">{opt.label}</span>
                            {isSelected && (
                              <Check className="w-4 h-4 text-[#F28C00] shrink-0" aria-hidden="true" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              }

              const optIndex = flatCursor++;
              const isSelected = node.value === currentValue;
              const isHighlighted = optIndex === highlightedIndex;
              return (
                <button
                  key={`${node.value}-${optIndex}`}
                  ref={(el) => {
                    if (el) optionRefs.current.set(optIndex, el);
                    else optionRefs.current.delete(optIndex);
                  }}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  disabled={node.disabled}
                  onMouseEnter={() => !node.disabled && setHighlightedIndex(optIndex)}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    if (!node.disabled) selectValue(node.value);
                  }}
                  className={`w-full text-left px-2.5 py-2 rounded-md text-[13px] leading-5 flex items-center justify-between gap-2.5 transition-colors ${
                    node.disabled
                      ? 'text-[#98A2B3] cursor-not-allowed opacity-60'
                      : isSelected
                        ? isHighlighted
                          ? 'bg-[#FFEDD5] text-[#9A3412] font-semibold cursor-pointer'
                          : 'bg-[#FFF6EB] text-[#B45309] font-semibold cursor-pointer'
                        : isHighlighted
                          ? 'bg-[#F4F5F7] text-[#111318] font-medium cursor-pointer'
                          : 'text-[#111318] font-normal hover:bg-[#F4F5F7] cursor-pointer'
                  }`}
                >
                  <span className="break-words min-w-0">{node.label}</span>
                  {isSelected && (
                    <Check className="w-4 h-4 text-[#F28C00] shrink-0" aria-hidden="true" />
                  )}
                </button>
              );
            })}
          </div>,
          document.body,
        )}
    </>
  );
}
