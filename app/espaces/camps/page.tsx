import { creerPageEspace } from '@/components/ecosysteme/pages';

const page = creerPageEspace('camps');

export const generateMetadata = page.generateMetadata;
export default page.Page;
