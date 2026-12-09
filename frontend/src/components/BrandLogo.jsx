import horizontal from '../assets/logoHorizontal.svg';
import horizontalDark from '../assets/logoHorizontalDark.svg';
import vertical from '../assets/logoVertical.svg';
import verticalDark from '../assets/logoVerticalDark.svg';

export default function BrandLogo({ stacked = false }) {
  const light = stacked ? vertical : horizontal;
  const dark = stacked ? verticalDark : horizontalDark;
  const size = stacked ? 'h-24 w-auto' : 'h-10 w-auto';

  return (
    <span className={stacked ? 'vial-brand vial-brand-stacked mx-auto mb-5' : 'vial-brand'}>
      <img src={light} alt="VialApp" className={`vial-brand-light ${size}`} />
      <img src={dark} alt="VialApp" className={`vial-brand-dark ${size}`} />
    </span>
  );
}
