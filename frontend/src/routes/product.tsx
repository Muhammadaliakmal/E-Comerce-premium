/**
 * Product detail. Stage 5 places it in the shell and reads the `:slug` param; the gallery,
 * turntable, buy panel, and spec list — plus the shared-element morph from the grid tile —
 * arrive in Stage 8.
 */
import type { MetaFunction } from 'react-router';
import { useParams } from 'react-router';
import { PlaceholderPage } from '../shell/PlaceholderPage.tsx';

export const handle = { title: 'Product', breadcrumb: 'Catalog / Product' };
export const meta: MetaFunction = () => [{ title: 'Product — CartFlow' }];

export default function Product(): React.JSX.Element {
  const { slug } = useParams();

  return (
    <PlaceholderPage
      kicker="Product"
      title={slug ? slug.replace(/-/g, ' ') : 'Product'}
      lead="The gallery, drag-to-rotate turntable, finish picker, quantity stepper, and spec rows land in Stage 8. This route resolves its slug and sits correctly in the shell today."
    />
  );
}
