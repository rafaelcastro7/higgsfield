import { Suspense, lazy, type ReactNode } from 'react';
import type { RouteObject } from 'react-router-dom';
import { Layout } from '@/components/layout/Layout';

const Home = lazy(() => import('@/pages/Home'));
const Explore = lazy(() => import('@/pages/Explore'));
const Create = lazy(() => import('@/pages/Create'));
const Library = lazy(() => import('@/pages/Library'));
const Pricing = lazy(() => import('@/pages/Pricing'));
const Profile = lazy(() => import('@/pages/Profile'));
const NotFound = lazy(() => import('@/pages/NotFound'));

function withSuspense(node: ReactNode) {
  return (
    <Suspense
      fallback={
        <div className="container-hf grid min-h-[40vh] place-items-center py-12 text-sm text-zinc-500">
          Loading...
        </div>
      }
    >
      {node}
    </Suspense>
  );
}

export const routes: RouteObject[] = [
  {
    path: '/',
    element: <Layout />,
    children: [
      { index: true, element: withSuspense(<Home />) },
      { path: 'explore', element: withSuspense(<Explore />) },
      { path: 'create', element: withSuspense(<Create />) },
      { path: 'library', element: withSuspense(<Library />) },
      { path: 'pricing', element: withSuspense(<Pricing />) },
      { path: 'profile', element: withSuspense(<Profile />) },
      { path: '*', element: withSuspense(<NotFound />) },
    ],
  },
];
