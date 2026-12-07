import { ReactNode } from 'react';

interface HomePageLayoutProps {
  title?: string;
  children?: ReactNode;
}

// Page head (title, canonical, favicons) is rendered by the SSG shell in
// ssg/app.tsx; this layout only renders the body markup and global styles.
const HomePageLayout = ({ children }: HomePageLayoutProps) => {
  return (
    <div className="page">
      <main>
        <div className="page-main">{children}</div>
      </main>
      <style global jsx>{`
        html,
        body {
          background-color: #fff;
          color: #000;
          font-size: 18px;
        }

        a {
          text-decoration: none;
          color: #0652dd;
        }

        a:hover {
          text-decoration: underline;
        }

        * {
          box-sizing: border-box;
        }

        li a {
          line-height: 1.8;
        }

        @media (min-width: 60em) {
          li a {
            line-height: 1.2;
          }
        }
      `}</style>
    </div>
  );
};

export default HomePageLayout;
