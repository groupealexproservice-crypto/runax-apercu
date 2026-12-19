import { creerPageEspace } from '@/components/ecosysteme/pages';

const page = creerPageEspace('academy');

export const generateMetadata = page.generateMetadata;
export default page.Page;
