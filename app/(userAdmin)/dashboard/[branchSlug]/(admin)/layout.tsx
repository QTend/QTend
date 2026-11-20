import { notFound, redirect } from "next/navigation";
import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/api/auth/[...nextauth]/auth';
import { getCurrentBranch } from '@/lib/get-current-branch';
import { MenuItemProvider } from '@/context/MenuItemContext';
import { CategoryProvider } from '@/context/CategoryContext';
import { Navbar } from '@/components/userAdmin/ui/layouts/Navbar'; 
import { Header } from "@/components/userAdmin/ui/layouts/Haeder";
import { UserAdminProvider } from "@/context/UserAdminContext";
import GlobalOrderListener from "@/context/GlobalOrderListener";
import { WaiterNotification } from "@/components/userAdmin/ui/WaiterNotification";
import { Metadata } from "next";
import { NotificationProvider } from "@/context/NotificationContext";
import { ZoneProvider } from "@/context/ZoneContext";
import TrialLockWrapper from "@/components/userAdmin/ui/TrialLockWrapper";

export const metadata: Metadata = {
  title: "Qtend | Smart QR Menus & Kitchen Management System",
};

export default async function UserAdminDashboardLayout({
  children,
  params
}: Readonly<{
  children: React.ReactNode;
  params: Promise<{branchSlug: string}>
}>) {
  const { branchSlug } = await params; 
  const session: any = await getServerSession(authOptions)

  if (!session?.user?.id) {
    redirect('/auth/sign-in');
  }

  const data = await getCurrentBranch(branchSlug)
  if (!data) notFound();

  const isTrial = data?.branch?.plans?.isTrial !== false;
  const expiryTimestamp = new Date(data?.branch?.plans?.expiryDate).getTime();
  const initialIsExpired = isTrial && Date.now() > expiryTimestamp;
  
  return (
    <UserAdminProvider branch={data?.branch} user={data?.user} hasActiveZones={data?.hasActiveZones}>
    <CategoryProvider branch={data?.branch}>
      <ZoneProvider branch={data?.branch}>
        <MenuItemProvider branch={data?.branch}>
        <GlobalOrderListener />
        <NotificationProvider>
          <TrialLockWrapper 
            initialIsExpired={initialIsExpired} 
            expiryTimestamp={expiryTimestamp}
            isTrial={isTrial}
            branchSlug={branchSlug}
          >
            {/* Added pb-20 on mobile to account for the new bottom nav bar */}
            <div className='min-h-screen flex flex-col md:gap-5 pb-20 md:pb-0 bg-[#F9FAFB] md:bg-transparent'>
            <Header  branch={data?.branch} />
            <WaiterNotification />
            <Navbar branch={data?.branch} />
            <div className='max-w-7xl mx-auto flex-1 w-full pb-10'>
              {children} 
            </div> 
          </div> 
          </TrialLockWrapper>
        </NotificationProvider>
       </MenuItemProvider>
      </ZoneProvider>
    </CategoryProvider>
    </UserAdminProvider>
  );
}