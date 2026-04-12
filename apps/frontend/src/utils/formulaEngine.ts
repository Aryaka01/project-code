/**
 * Formula Engine — Safe N-Level Expression Evaluator
 *
 * Uses mathjs for safe evaluation (no eval(), no JS injection).
 * Supports: +  -  *  /  ^  %  ()  round  floor  ceil  abs  min  max  sqrt  pow  log
 * Field tokens: {{fieldCode}}  →  replaced with actual form values before evaluation
 */

export type FormulaTrigger = 'onChange' | 'onBlur' | 'onSubmit';
export type FormulaOnError = 'showZero' | 'showBlank' | 'showError';

export type FormulaResultFormat = {
  decimals: number;
  prefix: string;
  suffix: string;
};

export type FormulaConfig = {
  enabled: boolean;
  expression: string;
  trigger: FormulaTrigger;
  resultFormat: FormulaResultFormat;
  onError: FormulaOnError;
};

/**
 * Extract all unique {{fieldCode}} tokens from a formula expression.
 * Example: "({{A}} + {{B}}) * {{A}}"  →  ["A", "B"]
 */
export function extractFieldTokens(expression: string): string[] {
  const matches = expression.match(/\{\{([^}]+)\}\}/g) ?? [];
  const unique = [...new Set(matches.map((m) => m.slice(2, -2).trim()))];
  return unique.filter(Boolean);
}

/**
 * Build a preview string of the formula with field labels substituted.
 * Example: "{{UK-FCL-00010_0}} + {{UK-FCL-00011_0}}"
 *       →  "[Area] + [Extra Area]"
 */
export function buildFormulaPreview(
  expression: string,
  fieldLabelMap: Record<string, string>,
): string {
  return expression.replace(/\{\{([^}]+)\}\}/g, (_, code) => {
    const trimmed = code.trim();
    return `[${fieldLabelMap[trimmed] ?? trimmed}]`;
  });
}

/**
 * Format a numeric result according to the result format config.
 */
export function formatResult(value: number, format: Partial<FormulaResultFormat>): string {
  const decimals = format.decimals ?? 2;
  const prefix = format.prefix ?? '';
  const suffix = format.suffix ?? '';
  return `${prefix}${value.toFixed(decimals)}${suffix}`;
}

/**
 * Safely evaluate a formula expression with given field values.
 *
 * Steps:
 *  1. Extract {{fieldCode}} tokens → map to safe variable names (f0_, f1_, ...)
 *  2. Build a scope object with numeric values
 *  3. Call mathjs evaluate(expr, scope)
 *  4. Return result or error
 *
 * Returns: { value, formatted, error }
 */
export async function evaluateFormula(
  expression: string,
  fieldValues: Record<string, string | number>,
  format?: Partial<FormulaResultFormat>,
): Promise<{ value: number | null; formatted: string; error: string | null }> {
  if (!expression.trim()) {
    return { value: null, formatted: '', error: null };
  }

  try {
    // Dynamic import to avoid SSR issues and keep initial bundle light
    const { evaluate } = await import('mathjs');

    // Map each unique token to a safe JS identifier
    const tokenMap = new Map<string, string>();
    const scope: Record<string, number> = {};
    let expr = expression;

    const tokens = expression.match(/\{\{([^}]+)\}\}/g) ?? [];
    tokens.forEach((token) => {
      if (!tokenMap.has(token)) {
        const fieldCode = token.slice(2, -2).trim();
        const varName = `_fv${tokenMap.size}`;
        tokenMap.set(token, varName);
        const raw = fieldValues[fieldCode];
        scope[varName] = parseFloat(String(raw ?? 0)) || 0;
      }
    });

    // Replace all tokens in expression
    tokenMap.forEach((varName, token) => {
      // Use split/join to avoid regex issues with special chars in fieldCode
      expr = expr.split(token).join(varName);
    });

    const raw = evaluate(expr, scope);
    const numResult = Number(raw);

    if (!isFinite(numResult) || isNaN(numResult)) {
      return { value: null, formatted: '', error: 'Result is not a finite number (check for division by zero)' };
    }

    return {
      value: numResult,
      formatted: formatResult(numResult, format ?? {}),
      error: null,
    };
  } catch (err: any) {
    return {
      value: null,
      formatted: '',
      error: String(err?.message ?? 'Invalid formula expression'),
    };
  }
}

// Module-level cache for the mathjs evaluate function.
// Populated by evaluateFormula() on first call. Used by evaluateFormulaSync().
let _cachedEvaluate: ((expr: string, scope: Record<string, number>) => unknown) | null = null;

/**
 * Pre-load mathjs asynchronously and cache the evaluate function.
 * Call this once in a useEffect so evaluateFormulaSync works immediately after.
 */
export async function preloadMathjs(): Promise<void> {
  if (_cachedEvaluate) return;
  const { evaluate } = await import('mathjs');
  _cachedEvaluate = evaluate as (expr: string, scope: Record<string, number>) => unknown;
}

/**
 * Synchronous version for cases where async is not practical.
 * Requires preloadMathjs() or evaluateFormula() to have been called first.
 * Falls back gracefully if mathjs is not yet loaded.
 */
export function evaluateFormulaSync(
  expression: string,
  fieldValues: Record<string, string | number>,
  format?: Partial<FormulaResultFormat>,
): { value: number | null; formatted: string; error: string | null } {
  if (!expression.trim()) return { value: null, formatted: '', error: null };

  const evaluate = _cachedEvaluate;
  if (!evaluate) {
    // mathjs not loaded yet — return silent empty (will update once loaded)
    return { value: null, formatted: '', error: null };
  }

  try {
    const tokenMap = new Map<string, string>();
    const scope: Record<string, number> = {};
    let expr = expression;

    const tokens = expression.match(/\{\{([^}]+)\}\}/g) ?? [];
    tokens.forEach((token) => {
      if (!tokenMap.has(token)) {
        const fieldCode = token.slice(2, -2).trim();
        const varName = `_fv${tokenMap.size}`;
        tokenMap.set(token, varName);
        scope[varName] = parseFloat(String(fieldValues[fieldCode] ?? 0)) || 0;
      }
    });

    tokenMap.forEach((varName, token) => {
      expr = expr.split(token).join(varName);
    });

    const raw = evaluate(expr, scope);
    const numResult = Number(raw);

    if (!isFinite(numResult) || isNaN(numResult)) {
      return { value: null, formatted: '', error: 'Result is not a finite number (check for division by zero)' };
    }

    return {
      value: numResult,
      formatted: formatResult(numResult, format ?? {}),
      error: null,
    };
  } catch (err: unknown) {
    return {
      value: null,
      formatted: '',
      error: String((err as Error)?.message ?? 'Invalid formula expression'),
    };
  }
}

/** Default empty formula config */
export const DEFAULT_FORMULA_CONFIG: FormulaConfig = {
  enabled: false,
  expression: '',
  trigger: 'onChange',
  resultFormat: { decimals: 2, prefix: '', suffix: '' },
  onError: 'showZero',
};

/** Operator buttons config for UI */
export const FORMULA_OPERATORS = [
  { label: '+', insert: ' + ', title: 'Addition' },
  { label: '−', insert: ' - ', title: 'Subtraction' },
  { label: '×', insert: ' * ', title: 'Multiplication' },
  { label: '÷', insert: ' / ', title: 'Division' },
  { label: '(', insert: '(', title: 'Open Parenthesis' },
  { label: ')', insert: ')', title: 'Close Parenthesis' },
  { label: '^', insert: ' ^ ', title: 'Power / Exponent' },
  { label: '%', insert: ' % ', title: 'Modulo (Remainder)' },
];

/** Function buttons config for UI */
export const FORMULA_FUNCTIONS = [
  { label: 'ROUND(n, d)', insert: 'round(, 2)', title: 'Round to d decimal places' },
  { label: 'FLOOR(n)', insert: 'floor()', title: 'Round down to nearest integer' },
  { label: 'CEIL(n)', insert: 'ceil()', title: 'Round up to nearest integer' },
  { label: 'ABS(n)', insert: 'abs()', title: 'Absolute value' },
  { label: 'MIN(a, b)', insert: 'min(, )', title: 'Minimum of two values' },
  { label: 'MAX(a, b)', insert: 'max(, )', title: 'Maximum of two values' },
  { label: 'SQRT(n)', insert: 'sqrt()', title: 'Square root' },
  { label: 'POW(b, e)', insert: 'pow(, )', title: 'Power: base ^ exponent' },
  { label: 'LOG(n)', insert: 'log()', title: 'Natural logarithm' },
  { label: 'LOG10(n)', insert: 'log(, 10)', title: 'Base-10 logarithm' },
];
