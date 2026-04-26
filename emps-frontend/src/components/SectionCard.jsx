const SectionCard = ({ title, subtitle, actions, children, className = "" }) => (
  <section className={`section-card ${className}`.trim()}>
    {(title || subtitle || actions) && (
      <header className="section-card-header">
        <div>
          {title && <h2>{title}</h2>}
          {subtitle && <p>{subtitle}</p>}
        </div>
        {actions && <div className="section-card-actions">{actions}</div>}
      </header>
    )}
    <div className="section-card-body">{children}</div>
  </section>
);

export default SectionCard;
