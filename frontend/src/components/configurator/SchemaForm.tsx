import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';

interface JsonSchemaProperty {
  type?: 'string' | 'number' | 'boolean';
  title?: string;
  format?: string;
  default?: unknown;
}

interface JsonSchema {
  type?: 'object';
  required?: string[];
  properties?: Record<string, JsonSchemaProperty>;
}

interface SchemaFormProps {
  schema: JsonSchema;
  values: Record<string, unknown>;
  onChange: (values: Record<string, unknown>) => void;
}

/**
 * Рендерит форму параметров подключения по JSON Schema драйвера (driver.configSchema),
 * чтобы конфигуратор не нужно было переписывать под каждого нового производителя.
 */
export function SchemaForm({ schema, values, onChange }: SchemaFormProps) {
  const properties = schema.properties ?? {};
  const required = new Set(schema.required ?? []);

  const setValue = (key: string, value: unknown) => {
    onChange({ ...values, [key]: value });
  };

  return (
    <div className="flex flex-col gap-4">
      {Object.entries(properties).map(([key, prop]) => {
        const label = prop.title ?? key;
        const isRequired = required.has(key);
        const inputId = `schema-field-${key}`;

        if (prop.type === 'boolean') {
          return (
            <label key={key} className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={Boolean(values[key] ?? prop.default ?? false)}
                onChange={(e) => setValue(key, e.target.checked)}
              />
              {label}
            </label>
          );
        }

        const currentValue =
          (values[key] as string | number | undefined) ?? (prop.default as string | number | undefined) ?? '';

        if (prop.format === 'textarea' || prop.format === 'json') {
          return (
            <div key={key} className="flex flex-col gap-1.5">
              <Label htmlFor={inputId}>
                {label}
                {isRequired && <span className="text-destructive"> *</span>}
              </Label>
              <Textarea
                id={inputId}
                required={isRequired}
                value={currentValue as string}
                onChange={(e) => setValue(key, e.target.value)}
                placeholder={prop.format === 'json' ? '[]' : undefined}
              />
            </div>
          );
        }

        return (
          <div key={key} className="flex flex-col gap-1.5">
            <Label htmlFor={inputId}>
              {label}
              {isRequired && <span className="text-destructive"> *</span>}
            </Label>
            <Input
              id={inputId}
              type={prop.format === 'password' ? 'password' : prop.type === 'number' ? 'number' : 'text'}
              required={isRequired}
              value={currentValue}
              onChange={(e) =>
                setValue(key, prop.type === 'number' ? e.target.valueAsNumber : e.target.value)
              }
            />
          </div>
        );
      })}
    </div>
  );
}
