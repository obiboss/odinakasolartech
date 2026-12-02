import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import ChatWidget from "@/components/chat/ChatWidget.client";
import CartDrawer from "@/components/cart/CartDrawer.client";
import PublicContentGuard from "@/components/layout/PublicContentGuard.client";

export default function SiteLayout({ children }) {
  return (
    <>
      <PublicContentGuard>
        <Header />
        <main className="pt-24 md:pt-16">{children}</main>
        <Footer />
      </PublicContentGuard>
      <ChatWidget />
      <CartDrawer />
    </>
  );
}
