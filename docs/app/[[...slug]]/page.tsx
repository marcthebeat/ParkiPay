import { generateStaticParamsFor, importPage } from 'nextra/pages';
import { useMDXComponents as getMDXComponents } from '../../mdx-components';

export const generateStaticParams = generateStaticParamsFor('slug');

type Props = { params: Promise<{ slug?: string[] }> };

export async function generateMetadata({ params }: Props) {
  return (await importPage((await params).slug)).metadata;
}

export default async function Page(props: Props) {
  const params = await props.params;
  const { default: Content, toc, metadata, sourceCode } = await importPage(params.slug);
  const Wrapper = getMDXComponents().wrapper;
  return (
    <Wrapper toc={toc} metadata={metadata} sourceCode={sourceCode}>
      <Content {...props} params={params} />
    </Wrapper>
  );
}
