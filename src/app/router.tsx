import {
  createRootRoute,
  createRoute,
  createRouter,
  type RouterHistory,
} from '@tanstack/react-router';
import { Home } from '../pages/Home.tsx';
import { NotFound } from '../pages/NotFound.tsx';
import { ProfilePage } from '../pages/ProfilePage.tsx';
import { Layout } from './Layout.tsx';

export function createAppRouter(history?: RouterHistory) {
  const root = createRootRoute({ component: Layout, notFoundComponent: NotFound });
  const home = createRoute({ getParentRoute: () => root, path: '/', component: Home });
  const profile = createRoute({
    getParentRoute: () => root,
    path: '/profile',
    component: ProfilePage,
  });
  return createRouter({
    routeTree: root.addChildren([home, profile]),
    ...(history ? { history } : {}),
  });
}
