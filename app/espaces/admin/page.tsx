import { creerPageEspace } from '@/components/ecosysteme/pages';

const page = creerPageEspace('admin');

export const generateMetadata = page.generateMetadata;
export default page.Page;
