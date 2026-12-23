import { creerPageEspace } from '@/components/ecosysteme/pages';

const page = creerPageEspace('communaute');

export const generateMetadata = page.generateMetadata;
export default page.Page;
