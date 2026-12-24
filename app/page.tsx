import { About } from '@/components/about/About';
import { FilmHero } from '@/components/film/FilmHero';
import { Splash } from '@/components/film/Splash';
import { Menu } from '@/components/menu/Menu';
import { Nav } from '@/components/nav/Nav';
import { OrderPad } from '@/components/order/OrderPad';
import { OrderProvider } from '@/components/order/OrderProvider';
import { BagRing } from '@/components/ring/BagRing';
import { Footer } from '@/components/shared/Footer';
import { JumpLink } from '@/components/shared/JumpLink';
import { PourTransition } from '@/components/shared/PourTransition';
import { StageProvider } from '@/components/shared/StageProvider';
import { Visit } from '@/components/visit/Visit';

export default function Page() {
  return <StageProvider><OrderProvider>
    <JumpLink className="skip" to="menu">Skip to the menu</JumpLink>
    <Nav/>
    <main id="top">
      <FilmHero/>
      <BagRing/>
      <Menu/>
      <Visit/>
      <About/>
    </main>
    <Footer/>
    <OrderPad/>
    <PourTransition/>
    <Splash/>
  </OrderProvider></StageProvider>;
}
