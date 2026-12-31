import { localeChangeEvent, translate } from './localization';
import options from './options';
import { Roulette } from './roulette';

const roulette = new Roulette();
Object.assign(window, {
  roulette,
  options,
  initMapSelector(onMapChange: () => void) {
    const select = document.querySelector<HTMLSelectElement>('#sltMap')!;
    const maps = roulette.getMaps();
    const key = 'lucky-drop-classic.map';
    function render() {
      const selected = roulette.getCurrentMap()?.index ?? 0;
      select.replaceChildren(...maps.map(({ title, index }) => new Option(translate(title), String(index))));
      select.selectedIndex = selected;
    }
    const change = () => {
      roulette.setMap(select.selectedIndex);
      localStorage.setItem(key, select.value);
      onMapChange();
    };
    render();
    const saved = Number(localStorage.getItem(key));
    if (Number.isInteger(saved) && saved > 0 && saved < maps.length) {
      select.selectedIndex = saved;
      change();
    }
    select.addEventListener('change', change);
    document.addEventListener(localeChangeEvent, render);
  },
});
