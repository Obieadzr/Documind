import { ExternalLink } from 'lucide-react';
import { API_BASE_URL } from '../../services/api';
import { DocuMindLogo } from '../common/DocuMindLogo';

interface FooterProps {
  onOpenWorkspace: () => void;
}

export function Footer({ onOpenWorkspace }: FooterProps) {
  const backendOrigin = API_BASE_URL.replace(/\/api\/v1\/?$/, '');
  const docsUrl = `${backendOrigin}/docs`;
  const healthUrl = `${API_BASE_URL.replace(/\/$/, '')}/health`;

  return (
    <footer className="border-t border-dm-border/70 bg-dm-bg">
      <div className="mx-auto max-w-[1440px] px-5 py-14 sm:px-8 lg:px-12">
        <div className="grid gap-10 md:grid-cols-12">
          <div className="md:col-span-5">
            <DocuMindLogo />
            <p className="mt-3 max-w-sm text-[13px] leading-relaxed text-dm-secondary">
              Visual document question answering powered by LayoutLMv3 and Azure
              Document Intelligence. Designed for transparent span extraction over
              scanned documents.
            </p>
          </div>

          <div className="md:col-span-2">
            <h4 className="text-[12px] font-semibold text-dm-text">Product</h4>
            <ul className="mt-3.5 space-y-2.5 text-[13px] text-dm-subtext">
              <li>
                <button
                  type="button"
                  onClick={onOpenWorkspace}
                  className="transition-colors hover:text-dm-text"
                >
                  QA Workspace
                </button>
              </li>
              <li>
                <a href="#see-it-work" className="transition-colors hover:text-dm-text">
                  How it Works
                </a>
              </li>
              <li>
                <a href="#architecture" className="transition-colors hover:text-dm-text">
                  Architecture
                </a>
              </li>
            </ul>
          </div>

          <div className="md:col-span-2">
            <h4 className="text-[12px] font-semibold text-dm-text">Documentation</h4>
            <ul className="mt-3.5 space-y-2.5 text-[13px] text-dm-subtext">
              <li>
                <a
                  href={docsUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 transition-colors hover:text-dm-text"
                >
                  OpenAPI Docs
                  <ExternalLink className="h-3 w-3" strokeWidth={1.6} />
                </a>
              </li>
              <li>
                <a
                  href={healthUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 transition-colors hover:text-dm-text"
                >
                  API Health
                  <ExternalLink className="h-3 w-3" strokeWidth={1.6} />
                </a>
              </li>
              <li>
                <a href="#architecture" className="transition-colors hover:text-dm-text">
                  Supported Formats
                </a>
              </li>
            </ul>
          </div>

          <div className="md:col-span-3">
            <h4 className="text-[12px] font-semibold text-dm-text">
              Technology &amp; Source
            </h4>
            <ul className="mt-3.5 space-y-2.5 text-[13px] text-dm-subtext">
              <li>LayoutLMv3-Phase4 + PyTorch</li>
              <li>Azure Document Intelligence</li>
              <li>
                <a
                  href="https://github.com/Obieadzr/Documind"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-medium text-dm-secondary transition-colors hover:text-dm-text"
                >
                  GitHub Repository
                  <ExternalLink className="h-3 w-3" strokeWidth={1.6} />
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-start justify-between gap-3 border-t border-dm-border/70 pt-6 text-[12px] text-dm-subtext sm:flex-row sm:items-center">
          <p>© {new Date().getFullYear()} DocuMind. All rights reserved.</p>
          <p>
            Model span scores represent LayoutLMv3 token probability, not factual accuracy.
          </p>
        </div>
      </div>
    </footer>
  );
}
