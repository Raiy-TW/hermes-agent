import { Children, type ComponentProps, type CSSProperties, isValidElement, type ReactElement, type ReactNode, useMemo, useState } from 'react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { cn } from '@/lib/utils'

import { PluginSlot } from './slots'

export const components = {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Checkbox,
  Input,
  Label,
  PluginSlot,
  Select,
  SelectOption,
  Separator,
  Tabs,
  TabsList,
  TabsTrigger
}

function Card({ className, ...props }: ComponentProps<'div'>) {
  return <div className={className} data-slot="card" {...props} />
}

function CardHeader({ className, ...props }: ComponentProps<'div'>) {
  return <div className={className} data-slot="card-header" {...props} />
}

function CardTitle({ className, ...props }: ComponentProps<'div'>) {
  return <div className={className} data-slot="card-title" {...props} />
}

function CardContent({ className, ...props }: ComponentProps<'div'>) {
  return <div className={className} data-slot="card-content" {...props} />
}

function Label({ className, ...props }: ComponentProps<'label'>) {
  return <label className={className} data-slot="label" {...props} />
}

function Separator({ className, ...props }: ComponentProps<'div'>) {
  return <div className={className} data-slot="separator" role="separator" {...props} />
}

interface SelectProps {
  children?: ReactNode
  className?: string
  disabled?: boolean
  id?: string
  onValueChange?: (value: string) => void
  placeholder?: string
  style?: CSSProperties
  value?: string
}

interface SelectOptionProps {
  children: ReactNode
  value: string
}

interface SelectOptionData {
  label: string
  value: string
}

function Select({ children, className, disabled, id, onValueChange, placeholder, style, value }: SelectProps) {
  const [open, setOpen] = useState(false)
  const options = useMemo(() => collectOptions(children), [children])
  const selected = options.find(option => option.value === value)

  return (
    <div className={cn('relative', className)} id={id} style={style}>
      <button
        aria-expanded={open}
        aria-haspopup="listbox"
        className="desktop-input-chrome flex min-h-9 w-full items-center justify-between gap-2 rounded-[2.5px] px-2.5 py-1.5 text-left text-sm"
        disabled={disabled}
        onClick={() => !disabled && setOpen(current => !current)}
        role="combobox"
        type="button"
      >
        <span className={cn('truncate', !selected && 'text-muted-foreground')}>{selected?.label ?? placeholder ?? value ?? ''}</span>
        <span aria-hidden="true" className="text-muted-foreground">
          v
        </span>
      </button>

      {open && (
        <div className="absolute z-50 mt-1 max-h-60 w-full overflow-auto rounded-[3px] border bg-popover p-1 text-popover-foreground shadow-md" role="listbox">
          {options.map(option => (
            <button
              aria-selected={option.value === value}
              className={cn(
                'flex w-full cursor-pointer items-center rounded-[2px] px-2 py-1.5 text-left text-sm',
                option.value === value ? 'bg-accent text-accent-foreground' : 'hover:bg-accent/70'
              )}
              key={option.value}
              onClick={() => {
                onValueChange?.(option.value)
                setOpen(false)
              }}
              role="option"
              type="button"
            >
              {option.label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

function SelectOption(_props: SelectOptionProps) {
  return null
}

function collectOptions(children: ReactNode): SelectOptionData[] {
  const options: SelectOptionData[] = []

  Children.forEach(children, child => {
    if (!isValidElement(child)) {
      return
    }

    const element = child as ReactElement<{ children?: ReactNode; value?: unknown }>

    if (element.props.value !== undefined) {
      options.push({
        label: typeof element.props.children === 'string' ? element.props.children : String(element.props.value),
        value: String(element.props.value)
      })

      return
    }

    if (element.props.children) {
      options.push(...collectOptions(element.props.children))
    }
  })

  return options
}
