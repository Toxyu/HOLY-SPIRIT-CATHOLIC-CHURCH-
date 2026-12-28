import ReceiptView from "@/components/receipt-view";
export const dynamic="force-dynamic";
export default async function PaymentReceiptPage({params}:{params:Promise<{id:string}>}){
 const {id}=await params;
 return <ReceiptView transactionId={id}/>;
}
