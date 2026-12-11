import React from 'react';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  fullWidth = false,
  className = '',
  type = 'button',
  ...props
}) {
  const variantClass = {
    primary: 'cf-btn-primary',
    teal: 'cf-btn-teal',
    outline: 'cf-btn-outline',
    danger: 'cf-btn-danger',
    ghost: 'cf-btn-ghost',
  }[variant] || 'cf-btn-primary';

  const sizeClass = {
    sm: 'cf-btn-sm',
    md: '',
    lg: 'cf-btn-lg',
    icon: 'cf-btn-icon',
  }[size] || '';

  return (
    <button
      type={type}
      className={cn('cf-btn', variantClass, sizeClass, fullWidth && 'cf-btn-full', className)}
      {...props}
    >
      {children}
    </button>
  );
}

export function Card({ children, className = '', ...props }) {
  return (
    <div className={cn('cf-card', className)} {...props}>
      {children}
    </div>
  );
}

export function CardHeader({ children, className = '', ...props }) {
  return (
    <div className={cn('cf-card-header', className)} {...props}>
      {children}
    </div>
  );
}

export function CardTitle({ children, className = '', ...props }) {
  return (
    <h3 className={cn('cf-card-title', className)} {...props}>
      {children}
    </h3>
  );
}

export function CardDescription({ children, className = '', ...props }) {
  return (
    <p className={cn('cf-card-desc', className)} {...props}>
      {children}
    </p>
  );
}

export function CardContent({ children, className = '', ...props }) {
  return (
    <div className={cn('cf-card-body', className)} {...props}>
      {children}
    </div>
  );
}

export function Badge({ children, variant = 'default', className = '', ...props }) {
  const variantClass = {
    default: 'cf-badge-default',
    teal: 'cf-badge-teal',
    warning: 'cf-badge-warning',
    danger: 'cf-badge-danger',
    info: 'cf-badge-info',
  }[variant] || 'cf-badge-default';

  return (
    <span className={cn('cf-badge', variantClass, className)} {...props}>
      {children}
    </span>
  );
}

export function Input({ className = '', ...props }) {
  return <input className={cn('cf-input', className)} {...props} />;
}

export function Textarea({ className = '', ...props }) {
  return <textarea className={cn('cf-textarea', className)} {...props} />;
}

export function Select({ className = '', children, ...props }) {
  return (
    <select className={cn('cf-select', className)} {...props}>
      {children}
    </select>
  );
}

export function Label({ className = '', children, ...props }) {
  return (
    <label className={cn('cf-label', className)} {...props}>
      {children}
    </label>
  );
}

export function Modal({ open, onClose, title, subtitle, large = false, children }) {
  if (!open) return null;
  return (
    <div className="cf-modal-backdrop" onClick={onClose}>
      <div
        className={cn('cf-modal', large && 'cf-modal-lg')}
        onClick={(e) => e.stopPropagation()}
      >
        <button type="button" className="cf-modal-close" onClick={onClose} aria-label="Close">
          <X size={18} />
        </button>
        {title && <h3 style={{ margin: '0 0 6px', fontSize: 18 }}>{title}</h3>}
        {subtitle && <p className="cf-muted" style={{ marginBottom: 16 }}>{subtitle}</p>}
        {children}
      </div>
    </div>
  );
}
