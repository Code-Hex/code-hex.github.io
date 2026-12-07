import type { ComponentType } from 'react';
import HomePage from './pages/index';
import UnknownPage from './pages/unknown';
import StylishPage from './pages/stylish';
import GCPRolesPage from './pages/gcp_predefined_roles';
import ToolsIndexPage from './pages/tools/index';
import Base64Page from './pages/tools/base64';
import UrlEncodeDecodePage from './pages/tools/url-encode-decode';
import KeypairGeneratorPage from './pages/tools/keypair-generator';

export type HeadKind = 'main' | 'tools' | 'gcp';

export interface RouteDef {
  path: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  Component: ComponentType<any>;
  kind: HeadKind;
  title: string;
  description: string;
}

const HOME_DESCRIPTION =
  "codehex's homepage. There are links which are codehex has collected that I found interesting. In addition, information on each social networking site account.";

const GCP_TITLE = 'GCP Predefined Roles Finder - codehex.dev';
const GCP_DESCRIPTION = `You can look for Predefined Roles in GCP. Search in any language you enter - GCP Predefined Roles Finder - codehex.dev`;

export const routes: RouteDef[] = [
  {
    path: '/',
    Component: HomePage,
    kind: 'main',
    title: 'codehex homepage',
    description: HOME_DESCRIPTION,
  },
  {
    path: '/unknown/',
    Component: UnknownPage,
    kind: 'main',
    title: 'codehex homepage',
    description: HOME_DESCRIPTION,
  },
  {
    path: '/stylish/',
    Component: StylishPage,
    kind: 'main',
    title: 'codehex homepage',
    description: HOME_DESCRIPTION,
  },
  {
    path: '/gcp_predefined_roles/',
    Component: GCPRolesPage,
    kind: 'gcp',
    title: GCP_TITLE,
    description: GCP_DESCRIPTION,
  },
  {
    path: '/tools/',
    Component: ToolsIndexPage,
    kind: 'tools',
    title: 'Serverless Tools',
    description:
      'More Secure, More Fast. Server-independent web tools powered by Web Standard APIs.',
  },
  {
    path: '/tools/base64/',
    Component: Base64Page,
    kind: 'tools',
    title: 'Base64 encoder & decoder - Serverless Tools',
    description:
      'A tool for encoding text or binary data like images to base64 and vice versa',
  },
  {
    path: '/tools/url-encode-decode/',
    Component: UrlEncodeDecodePage,
    kind: 'tools',
    title: 'URL encoder & decoder - Serverless Tools',
    description: 'A tool for URL encoding text and vice versa',
  },
  {
    path: '/tools/keypair-generator/',
    Component: KeypairGeneratorPage,
    kind: 'tools',
    title: 'Private Key & Public Key Generator - Serverless Tools',
    description:
      'A tool to generate public key and private key pair. Supported Elliptic-curve-based algorithm and RSA-based algorithm.',
  },
];
