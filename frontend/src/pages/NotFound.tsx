import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { PageContainer } from '../components/ui/PageContainer';
import { useDocumentTitle } from '../hooks/useDocumentTitle';

export function NotFound() {
  useDocumentTitle('Page not found');

  return (
    <PageContainer className="pt-40 pb-32 min-h-[70vh] flex flex-col items-start justify-center">
      <p className="eyebrow opacity-0 animate-fade-in-up">Error 404</p>
      <h1 className="mt-4 font-heading text-4xl sm:text-5xl font-semibold tracking-tight text-text opacity-0 animate-fade-in-up stagger-1">
        Page not found
      </h1>
      <p className="mt-4 text-text-secondary max-w-md opacity-0 animate-fade-in-up stagger-2">
        The page you&rsquo;re looking for doesn&rsquo;t exist or has been moved.
      </p>
      <Link
        to="/"
        className="group mt-8 inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary text-white text-sm font-medium shadow-sm shadow-primary/25 hover:bg-primary-dark transition-colors duration-200 opacity-0 animate-fade-in-up stagger-3"
      >
        <ArrowLeft className="h-4 w-4 transition-transform duration-200 group-hover:-translate-x-0.5" />
        Back home
      </Link>
    </PageContainer>
  );
}
