import ReceiptPage from "@/components/receipt-page";
export default async function Page({params}:{params:Promise<{id:string}>}){const {id}=await params;return <ReceiptPage id={id}/>}
