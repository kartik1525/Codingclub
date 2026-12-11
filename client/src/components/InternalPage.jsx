import { ArrowRight, ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import '../styles/internal.css';

export function PageHeader({ title, label = title, description }) {
  return (
    <header className="in-header">
      <div className="page-container">
        <nav aria-label="Breadcrumb">
          <ol className="in-breadcrumb">
            <li><Link to="/">Home</Link></li>
            <li><ChevronRight size={14} aria-hidden="true" /><span aria-current="page">{label}</span></li>
          </ol>
        </nav>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
    </header>
  );
}

export function FilterBar({ label, options, value, onChange, allRef }) {
  return (
    <fieldset className="in-filter">
      <legend>{label}</legend>
      <div className="in-controls">
        {options.map(option => (
          <button key={option.id} ref={option.id === 'all' ? allRef : undefined} type="button" className="in-control" aria-pressed={value === option.id} onClick={() => onChange(option.id)}>
            {option.label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

export function EmptyState({ title, children, onReset }) {
  return (
    <div className="in-empty">
      <h2>{title}</h2>
      <p>{children}</p>
      {onReset && <button type="button" className="in-control" onClick={onReset}>Reset filters</button>}
    </div>
  );
}

export function CallToAction({ title, description, children }) {
  return (
    <section className="in-callout">
      <div className="page-container in-callout__inner">
        <div><h2>{title}</h2><p>{description}</p></div>
        <div className="in-actions">{children}</div>
      </div>
    </section>
  );
}

export function ActionLink({ to, children, primary = false }) {
  return <Link to={to} className={primary ? 'membership-link' : 'in-text-link'}>{children}<ArrowRight size={17} aria-hidden="true" /></Link>;
}
