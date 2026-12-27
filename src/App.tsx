import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { useEffect, useState, lazy, Suspense } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { auth, db } from './lib/firebase';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { ThemeProvider } from './lib/ThemeContext';
import { startPresenceHeartbeat } from './services/presenceService';
import { ADMIN_EMAIL } from './lib/admin';
import ToastHost from './components/ToastHost';

// Lazy-loaded Pages (reduces initial 4G bundle size significantly)
const Home = lazy(() => import('./pages/Home'));
const Bible = lazy(() => import('./pages/Bible'));
const Media = lazy(() => import('./pages/Media'));
const Events = lazy(() => import('./pages/Events'));
const Gallery = lazy(() => import('./pages/Gallery'));
const Profile = lazy(() => import('./pages/Profile'));
const Admin = lazy(() => import('./pages/Admin'));
const Login = lazy(() => import('./pages/Login'));
const Notes = lazy(() => import('./pages/Notes'));
const Prayers = lazy(() => import('./pages/Prayers'));
const Podcast = lazy(() => import('./pages/Podcast'));
const Volunteer = lazy(() => import('./pages/Volunteer'));
const SettingsPage = lazy(() => import('./pages/Settings'));
const WebRadio = lazy(() => import('./pages/WebRadio'));
const Give = lazy(() => import('./pages/Give'));
const LiveStream = lazy(() => import('./pages/LiveStream'));
const Cells = lazy(() => import('./pages/Cells'));
const Courses = lazy(() => import('./pages/Courses'));
const Devotional = lazy(() => import('./pages/Devotional'));
const About = lazy(() => import('./pages/About'));
const ValidateCertificate = lazy(() => import('./pages/ValidateCertificate'));

// Components
import Sidebar from './components/layout/Sidebar';
import BottomNav from './components/layout/BottomNav';
import TopBar from './components/layout/TopBar';
import { User as UserIcon, Church } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useLocation, useNavigate, Link } from 'react-router-dom';
import { useTheme } from './lib/ThemeContext';
import { PlayerProvider } from './lib/PlayerContext';
import GlobalPlayer from './components/GlobalPlayer';
import GlobalSearchModal from './components/GlobalSearchModal';
import { DailyDevotionalNotification } from './components/DailyDevotionalNotification';
import { Onboarding } from './components/Onboarding';
import AITheologicalAssistant from './components/AITheologicalAssistant';
import TopNotificationBanner from './components/TopNotificationBanner';
import LockScreenNotificationBar from './components/LockScreenNotificationBar';
import IncomingCallModal from './components/chat/IncomingCallModal';
import DirectCallModal from './components/chat/DirectCallModal';
import InstallAppModal from './components/InstallAppModal';
import { CallSession, subscribeToIncomingCalls } from './services/callService';
import { subscribeToPushService } from './services/notificationService';
import { triggerCallNotification } from './services/notificationService';

// O chat agora vive dentro da rede social; links antigos de /chat caem na aba Chat do Social.
function LegacyChatRedirect() {
  const location = useLocation();
  const params = new URLSearchParams(location.search);
  params.set('tab', 'chat');
  return <Navigate to={`/social?${params.toString()}`} replace />;
}

export default function App() {
  const [user, setUser] = useState<User | null>(() => auth.currentUser);
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    let cleanupHeartbeat: (() => void) | null = null;

    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);

      if (cleanupHeartbeat) {
        cleanupHeartbeat();
        cleanupHeartbeat = null;
      }

      if (currentUser) {
        cleanupHeartbeat = startPresenceHeartbeat();

        // Asynchronous non-blocking background sync
        (async () => {
          try {
            const userSnap = await getDoc(doc(db, 'users', currentUser.uid));
            const existingData = userSnap.data();
            const existingPhoto = existingData?.photoURL || existingData?.avatarUrl;
            let cachedPhoto = '';
            try {
              cachedPhoto = localStorage.getItem(`church_user_photo_${currentUser.uid}`) || '';
            } catch {}
            const finalPhoto = existingPhoto || cachedPhoto || currentUser.photoURL || '';

            const syncPayload: any = {
              uid: currentUser.uid,
              email: currentUser.email,
              name: existingData?.displayName || existingData?.name || currentUser.displayName || currentUser.email?.split('@')[0] || '',
              isOnline: true,
              lastLogin: serverTimestamp(),
              lastSeen: serverTimestamp()
            };

            if (finalPhoto) {
              syncPayload.photoURL = finalPhoto;
              syncPayload.avatarUrl = finalPhoto;
            }

            await setDoc(doc(db, 'users', currentUser.uid), syncPayload, { merge: true });
          } catch (err) {
            console.debug("[Auth] Background user sync failed:", err);
          }

          if (currentUser.email === ADMIN_EMAIL) {
            setIsAdmin(true);
          } else {
            try {
              const adminDoc = await getDoc(doc(db, 'admins', currentUser.uid));
              let hasAdminByEmail = false;
              if (currentUser.email) {
                const adminDocEmail = await getDoc(doc(db, 'admins', currentUser.email.toLowerCase()));
                hasAdminByEmail = adminDocEmail.exists();
              }
              setIsAdmin(adminDoc.exists() || hasAdminByEmail);
            } catch (e) {
              setIsAdmin(false);
            }
          }

          // Auto-sync push subscription if notification permission is already granted
          if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
            subscribeToPushService(currentUser.uid).catch((err) => {
              console.debug('[Push] Auto sync on login note:', err);
            });
          }
        })();
      } else {
        setIsAdmin(false);
      }
    });

    return () => {
      if (cleanupHeartbeat) cleanupHeartbeat();
      unsubscribe();
    };
  }, []);

  if (!user) {
    // Remember deep links (notifications, WhatsApp shares) so the user lands
    // on the intended page right after logging in.
    if (window.location.pathname !== '/') {
      sessionStorage.setItem(
        'post_login_redirect',
        window.location.pathname + window.location.search
      );
    }
    return (
      <ThemeProvider>
        <Router>
          <Suspense fallback={<RouteLoadingFallback />}>
            <Routes>
              {/* Public: anyone can verify a course certificate */}
              <Route path="/validar-certificado" element={<ValidateCertificate />} />
              <Route path="/*" element={<Login />} />
            </Routes>
          </Suspense>
        </Router>
      </ThemeProvider>
    );
  }

  return (
    <ThemeProvider>
      <PlayerProvider>
        <Router>
          <AppContent user={user} isAdmin={isAdmin} />
        </Router>
      </PlayerProvider>
    </ThemeProvider>
  );
}

function RouteLoadingFallback() {
  return (
    <div className="min-h-[60vh] flex items-center justify-center">
      <div className="w-8 h-8 rounded-full border-2 border-purple-500/30 border-t-purple-500 animate-spin" />
    </div>
  );
}

function AppContent({ user, isAdmin }: { user: User | null, isAdmin: boolean }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { churchName } = useTheme();

  // After login, return to the deep link the user originally opened
  useEffect(() => {
    const target = sessionStorage.getItem('post_login_redirect');
    if (target && target !== '/' && location.pathname === '/') {
      sessionStorage.removeItem('post_login_redirect');
      navigate(target, { replace: true });
    } else if (target) {
      sessionStorage.removeItem('post_login_redirect');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Handle Service Worker notification click navigation without full page reload
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    const handleSwMessage = (event: MessageEvent) => {
      if (event.data?.type === 'NAVIGATE_TO' && event.data?.url) {
        navigate(event.data.url);
      }
    };
    navigator.serviceWorker.addEventListener('message', handleSwMessage);
    return () => navigator.serviceWorker.removeEventListener('message', handleSwMessage);
  }, [navigate]);

  // Real-time 1-on-1 Call Signaling State
  const [incomingCall, setIncomingCall] = useState<CallSession | null>(null);
  const [activeDirectCall, setActiveDirectCall] = useState<CallSession | null>(null);
  const [isInitiator, setIsInitiator] = useState(false);

  // Subscribe to incoming calls across the entire application
  useEffect(() => {
    if (!user?.uid) return;

    const unsubscribe = subscribeToIncomingCalls(user.uid, (call) => {
      // Only show incoming call if we are not already in that call
      if (call && activeDirectCall?.id !== call.id) {
        setIncomingCall(call);
        // Full-screen call UI rings in-app; the system notification is only
        // for when the app is in the background.
        if (document.visibilityState === 'visible') return;
        triggerCallNotification({
          callerName: call.caller.name,
          callType: call.type,
          callId: call.id,
          callerPhoto: call.caller.photoURL
        });
      } else if (!call) {
        setIncomingCall(null);
      }
    });

    return () => {
      unsubscribe();
    };
  }, [user?.uid, activeDirectCall?.id]);

  return (
    <div className="min-h-screen bg-transparent text-white font-sans flex flex-col relative z-0">
      {/* iOS 26 Abstract Background System */}
      <div className="fixed inset-0 pointer-events-none -z-10 overflow-hidden">
        <div className="absolute top-[-10%] left-[-10%] w-[50vw] h-[50vw] bg-purple-600/10 blur-[120px] rounded-full mix-blend-screen animate-[pulse_8s_ease-in-out_infinite]" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[60vw] h-[60vw] bg-blue-600/10 blur-[120px] rounded-full mix-blend-screen animate-[pulse_10s_ease-in-out_infinite_2s]" />
      </div>
      <ToastHost />
      <Sidebar isAdmin={isAdmin} user={user} />
      <TopBar />
      <TopNotificationBanner />
      <LockScreenNotificationBar />
      
      <main className={`flex-1 w-full lg:ml-[280px] px-0 lg:px-4 py-0 lg:py-6 lg:mb-0 lg:max-w-[calc(100%-280px)] overflow-x-hidden pt-0 lg:pt-6 ${(location.pathname.startsWith('/chat') || (location.pathname === '/social' && location.search.includes('tab=chat'))) ? 'pb-0' : 'pb-24'} lg:pb-6`}>
        <DailyDevotionalNotification user={user as User} />
        <Onboarding />
        <Suspense fallback={<RouteLoadingFallback />}>
          <AnimatePresence mode="wait">
            <Routes location={location} key={location.pathname}>
            <Route path="/" element={<PageWrapper><Home /></PageWrapper>} />
            <Route path="/bible" element={<PageWrapper><Bible /></PageWrapper>} />
            <Route path="/live" element={<PageWrapper><LiveStream /></PageWrapper>} />
            <Route path="/cells" element={<PageWrapper><Cells /></PageWrapper>} />
            <Route path="/courses" element={<PageWrapper><Courses /></PageWrapper>} />
            <Route path="/devotional" element={<PageWrapper><Devotional /></PageWrapper>} />
            <Route path="/about" element={<PageWrapper><About /></PageWrapper>} />
            <Route path="/validar-certificado" element={<PageWrapper><ValidateCertificate /></PageWrapper>} />
            <Route path="/media" element={<PageWrapper><Media /></PageWrapper>} />
            <Route path="/events" element={<PageWrapper><Events /></PageWrapper>} />
            <Route path="/gallery" element={<PageWrapper><Gallery /></PageWrapper>} />
            <Route path="/notes" element={<PageWrapper><Notes /></PageWrapper>} />
            <Route path="/social" element={<PageWrapper><Prayers /></PageWrapper>} />
            <Route path="/prayers" element={<Navigate to="/social" replace />} />
            <Route path="/chat" element={<LegacyChatRedirect />} />
            <Route path="/podcast" element={<PageWrapper><Podcast /></PageWrapper>} />
            <Route path="/webradio" element={<PageWrapper><WebRadio /></PageWrapper>} />
            <Route path="/give" element={<PageWrapper><Give /></PageWrapper>} />
            <Route path="/volunteer" element={<PageWrapper><Volunteer /></PageWrapper>} />
            <Route path="/profile" element={<PageWrapper><Profile user={user!} /></PageWrapper>} />
            <Route path="/settings" element={<PageWrapper><SettingsPage /></PageWrapper>} />
            <Route path="/admin" element={isAdmin ? <PageWrapper><Admin /></PageWrapper> : <Navigate to="/" />} />
            <Route path="*" element={<Navigate to="/" />} />
            </Routes>
          </AnimatePresence>
        </Suspense>
      </main>

      {/* Global Real-time Incoming Call Overlay (Instagram Style) */}
      <IncomingCallModal
        incomingCall={incomingCall}
        onAccept={(call) => {
          setIncomingCall(null);
          setActiveDirectCall(call);
          setIsInitiator(false);
        }}
        onDecline={() => {
          setIncomingCall(null);
        }}
      />

      {/* Global Active 1-on-1 Direct Call Modal */}
      {activeDirectCall && (
        <DirectCallModal
          isOpen={!!activeDirectCall}
          onClose={() => {
            setActiveDirectCall(null);
            setIncomingCall(null);
          }}
          callSession={activeDirectCall}
          isInitiator={isInitiator}
        />
      )}

      <GlobalPlayer />
      <GlobalSearchModal />
      <AITheologicalAssistant />
      <InstallAppModal />
      <BottomNav />
    </div>
  );
}

function PageWrapper({ children }: { children: React.ReactNode }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.98 }}
      transition={{ duration: 0.4, ease: "circOut" }}
    >
      {children}
    </motion.div>
  );
}
