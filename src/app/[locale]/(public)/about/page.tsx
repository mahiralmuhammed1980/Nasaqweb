import { staticPage } from "@/components/static-page";

const page = staticPage("about");

export const generateMetadata = page.generateMetadata;
export default page.Page;
