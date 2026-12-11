import { ActionLink, PageHeader } from './InternalPage.jsx';

export default function NotFoundView() {
  return (
    <>
      <PageHeader title="Page not found" label="404" description="The page you were looking for may have moved, or the address may be incomplete." />
      <section className="section-space">
        <div className="page-container in-recovery in-copy">
          <h2 className="in-title">Find your way back</h2>
          <p>Return to the club homepage, browse technical areas, or see what’s happening at BBS.</p>
          <div className="in-actions">
            <ActionLink to="/" primary>Return Home</ActionLink>
            <ActionLink to="/explore">Explore technical areas</ActionLink>
            <ActionLink to="/events">Browse events</ActionLink>
          </div>
        </div>
      </section>
    </>
  );
}
