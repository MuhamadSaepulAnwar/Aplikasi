import React, { useEffect, useState } from 'react';

interface NumericInputProps {
  value: number;
  onChange: (val: number) => void;
  min?: number;
  max?: number;
  allowDecimal?: boolean;
  emptyOnZero?: boolean;
  placeholder?: string;
  className?: string;
  disabled?: boolean;
  id?: string;
  title?: string;
  'aria-label'?: string;
}

/**
 * Controlled numeric input using type="text" + inputMode so users can freely
 * backspace/delete "0" without fighting auto-inserted zeros or cursor jumps.
 */
export const NumericInput: React.FC<NumericInputProps> = ({
  value,
  onChange,
  min = 0,
  max,
  allowDecimal = false,
  emptyOnZero = true,
  placeholder = '0',
  className = '',
  disabled = false,
  id,
  title,
  'aria-label': ariaLabel,
}) => {
  const formatProp = (num: number) => {
    const safe = Number.isFinite(num) ? num : 0;
    if (emptyOnZero && safe === 0) return '';
    return String(safe);
  };

  const [focused, setFocused] = useState(false);
  const [rawText, setRawText] = useState<string>(() => formatProp(value));

  useEffect(() => {
    if (!focused) {
      setRawText(formatProp(value));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, focused, emptyOnZero]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    let input = e.target.value;

    if (allowDecimal) {
      input = input.replace(/,/g, '.').replace(/[^0-9.]/g, '');
      const firstDot = input.indexOf('.');
      if (firstDot !== -1) {
        input = input.slice(0, firstDot + 1) + input.slice(firstDot + 1).replace(/\./g, '');
      }
      if (/^0\d/.test(input)) {
        input = input.replace(/^0+/, '') || '0';
      }
    } else {
      input = input.replace(/\D/g, '');
      if (input.length > 1 && input.startsWith('0')) {
        input = input.replace(/^0+/, '');
      }
    }

    setRawText(input);

    if (input === '' || input === '.') {
      onChange(0);
      return;
    }

    const parsed = Number(input);
    if (!Number.isFinite(parsed)) return;
    let clamped = parsed;
    if (max !== undefined && clamped > max) {
      clamped = max;
    }
    onChange(clamped);
  };

  const handleBlur = () => {
    setFocused(false);
    if (rawText === '' || rawText === '.') {
      const fallback = min > 0 ? min : 0;
      onChange(fallback);
      setRawText(formatProp(fallback));
      return;
    }
    let parsed = Number(rawText);
    if (!Number.isFinite(parsed)) parsed = min > 0 ? min : 0;
    if (parsed < min) parsed = min;
    if (max !== undefined && parsed > max) parsed = max;
    onChange(parsed);
    setRawText(formatProp(parsed));
  };

  return (
    <input
      id={id}
      type="text"
      inputMode={allowDecimal ? 'decimal' : 'numeric'}
      disabled={disabled}
      placeholder={placeholder}
      title={title}
      aria-label={ariaLabel}
      value={rawText}
      onFocus={(e) => {
        setFocused(true);
        if (value === 0 && emptyOnZero) {
          setRawText('');
        } else {
          window.requestAnimationFrame(() => e.target.select());
        }
      }}
      onChange={handleChange}
      onBlur={handleBlur}
      className={className}
    />
  );
};
