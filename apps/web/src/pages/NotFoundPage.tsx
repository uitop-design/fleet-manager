import { Link } from 'react-router';
import { PageTitle } from '../components/ui';

export function NotFoundPage() {
  return (
    <>
      <PageTitle title="Wrong turn" detail="There is no page at this address." />
      <Link to="/" className="text-sm font-semibold underline">
        Back to dispatch
      </Link>
    </>
  );
}
