// The screens of wave 6: timer, time, number, list of modes, to-do list, calendar and
// weather. In a file of their own; as everywhere, nothing Chrome 67 lacks.
import { css } from 'lit';

export const helperStyles = css`
  .timer,
  .time-set,
  .number-set,
  .listing,
  .forecast {
    position: relative;
    display: flex;
    flex: 1;
    flex-direction: column;
    align-items: stretch;
    min-width: 0;
    min-height: 0;
  }
  .huge {
    margin: 0;
    font-size: 104px;
    font-weight: 700;
    letter-spacing: -3px;
    line-height: 1;
    text-align: center;
    white-space: nowrap;
  }
  .huge small {
    /* Kept in a flex line too, which would otherwise glue the unit to the figure. */
    white-space: pre;
    font-size: 40px;
    letter-spacing: 0;
  }
  .huge.longer {
    font-size: 72px;
  }
  .slab {
    display: flex;
    flex: 1;
    align-items: center;
    justify-content: center;
    min-width: 0;
    border-radius: 18px;
    background: var(--tile);
  }
  .slab svg {
    width: 30px;
    height: 30px;
  }
  .slab + .slab {
    margin-left: 10px;
  }

  .huge.words {
    font-size: 48px;
    letter-spacing: -1px;
    line-height: 1.15;
    white-space: normal;
    overflow-wrap: anywhere;
  }
  .number-set > .keys.below {
    margin-top: 10px;
  }
  .update .facts {
    display: flex;
    flex: none;
    margin-bottom: 10px;
  }
  .update .fact {
    flex: 1;
    margin: 0;
    min-width: 0;
    text-align: center;
    color: var(--sub);
    font-size: 14px;
    font-weight: 600;
  }
  .update .fact + .fact {
    margin-left: 10px;
  }
  .fact b,
  .version {
    display: block;
    margin: 4px 0 0;
    color: var(--ink);
    font-size: 30px;
    overflow-wrap: anywhere;
  }
  .update .grow {
    flex: 1;
    min-height: 0;
  }
  .news h2 {
    margin: 0 0 6px;
    font-size: 14px;
    color: var(--sub);
  }
  .news .scroll {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
  }
  .news p {
    margin: 0;
    font-size: 20px;
    line-height: 1.35;
  }
  .progressing {
    justify-content: center;
    text-align: center;
  }
  .progressing > .huge {
    flex: none;
  }
  .install-progress {
    flex: none;
    height: 40px;
    margin-top: 18px;
    overflow: hidden;
    border-radius: 14px;
    background: var(--tile);
  }
  .install-progress span {
    display: block;
    height: 100%;
    background: repeating-linear-gradient(
        -45deg,
        rgba(0, 0, 0, 0.08) 0,
        rgba(0, 0, 0, 0.08) 6px,
        transparent 6px,
        transparent 12px
      )
      var(--accent);
  }
  .number-set.confirm {
    flex-direction: row;
  }
  .about {
    display: flex;
    flex: 1;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    min-width: 0;
    text-align: center;
  }
  .confirm .medal {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 80px;
    height: 80px;
    border-radius: 50%;
    background: var(--tile);
  }
  .confirm .medal svg {
    width: 40px;
    height: 40px;
  }
  .confirm zellige-push {
    flex: none;
    width: 104px;
  }

  .ring-dial {
    position: relative;
    flex: none;
    width: 274px;
    height: 274px;
    margin: 3px auto 0;
    text-align: center;
  }
  .ring-dial > svg {
    width: 274px;
    height: 274px;
  }
  .ring-dial circle {
    stroke-width: 26;
  }
  .ring-dial .ring-track {
    stroke: var(--tile);
  }
  .ring-dial .ring-arc {
    stroke: var(--accent);
  }
  .ring-dial .ring-knob {
    fill: var(--paper);
    stroke: var(--ink);
    stroke-width: 3;
  }
  .ring-dial .figure,
  .ring-dial .aside {
    position: absolute;
    right: 0;
    left: 0;
  }
  .ring-dial .figure {
    top: 100px;
    font-size: 60px;
    font-weight: 700;
    letter-spacing: -2px;
    line-height: 1;
  }
  .ring-dial .aside {
    top: 172px;
    color: var(--sub);
    font-size: 14px;
    font-weight: 500;
  }
  .ring-turn {
    position: absolute;
    top: 0;
    right: 0;
    bottom: 0;
    left: 0;
    border-radius: 50%;
    touch-action: none;
  }
  .ring-turn:focus {
    outline: 2px solid var(--ink);
  }
  .minute {
    position: absolute;
    bottom: 90px;
    width: 84px;
    height: 56px;
    border-radius: 20px;
    background: var(--tile);
    font-size: 16px;
    font-weight: 700;
  }
  .minute.earlier {
    left: 0;
  }
  .minute.later {
    right: 0;
  }
  .timer-acts {
    display: flex;
    margin-top: auto;
  }
  .timer-acts .key {
    flex: 1;
    justify-content: center;
    min-width: 0;
    height: 72px;
    border: 0;
    border-radius: 24px;
    background: var(--tile);
    font-size: 17px;
    font-weight: 700;
  }
  .timer-acts .key.on {
    background: var(--accent);
    color: var(--on-accent);
  }
  .timer-acts .key + .key {
    margin-left: 10px;
  }

  .steps-of {
    display: flex;
    flex: none;
    height: 92px;
  }
  .time-set .huge {
    display: flex;
    flex: 1;
    align-items: center;
    justify-content: center;
  }
  .time-under {
    display: flex;
    flex: none;
    margin-top: 8px;
    color: var(--sub);
    font-size: 14px;
    font-weight: 600;
  }
  .time-under span {
    flex: 1;
    text-align: center;
  }

  .number-set.side-by {
    flex-direction: row;
  }
  .gauge.number {
    flex: 1;
    width: auto;
    margin-right: 18px;
  }
  .gauge.number .steps {
    display: none;
  }
  .gauge.number .layer .figure {
    top: 22px;
    right: auto;
    bottom: auto;
    left: 22px;
    font-size: 58px;
  }
  .gauge.number .layer .figure small {
    font-size: 26px;
  }
  .column-of {
    display: flex;
    flex: none;
    flex-direction: column;
    width: 176px;
  }
  .column-of .slab + .slab {
    margin: 10px 0 0;
  }
  .number-set > .huge {
    display: flex;
    flex: 1;
    align-items: center;
    justify-content: center;
    font-size: 96px;
  }
  .pair-of {
    display: flex;
    flex: none;
    height: 154px;
  }

  .picks {
    display: grid;
    flex: 1;
    grid-template-columns: 1fr 1fr;
    grid-auto-rows: 100px;
    grid-gap: 10px;
    align-content: start;
    min-height: 0;
    overflow-y: auto;
  }
  .picks.few {
    grid-auto-rows: 1fr;
    align-content: stretch;
  }
  .pick {
    min-width: 0;
    padding: 8px;
    overflow: hidden;
    border-radius: 28px;
    background: var(--tile);
    font-size: 24px;
    font-weight: 700;
  }
  .pick.on {
    background: var(--accent);
    color: var(--on-accent);
  }

  .entries {
    flex: 1;
    min-height: 0;
    padding: 0 4px;
    overflow-y: auto;
  }
  .entries,
  .entries button,
  .picks,
  .picks button,
  .weather-facts {
    touch-action: pan-y;
  }
  .entries .row {
    display: flex;
    align-items: center;
    box-sizing: border-box;
    width: 100%;
    min-height: 54px;
    margin-bottom: 8px;
    padding: 8px 14px;
    border: 1px solid var(--edge);
    border-radius: 18px;
    background: var(--tile);
    text-align: left;
  }
  .entries .of {
    flex: 1;
    min-width: 0;
  }
  .entries .of span,
  .entries .label {
    display: block;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .entries .label {
    font-size: 17px;
    font-weight: 700;
  }
  .entries .note,
  .entries .due {
    margin-top: 3px;
    color: var(--sub);
    font-size: 13px;
    font-weight: 600;
  }
  .entries .due.late {
    color: #ff7b66;
  }
  .entries .done .label {
    color: var(--sub);
    text-decoration: line-through;
  }
  .tick,
  .bullet {
    flex: none;
    box-sizing: border-box;
    margin-right: 16px;
  }
  .tick {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 30px;
    height: 30px;
    border: 2px solid var(--line);
    border-radius: 50%;
  }
  .done .tick {
    border-color: var(--accent);
    background: var(--accent);
    color: var(--on-accent);
  }
  .bullet {
    width: 8px;
    height: 8px;
    margin-left: 11px;
    margin-right: 27px;
    border-radius: 50%;
    background: var(--ink);
  }
  .clear {
    flex: none;
    height: 46px;
    margin: 4px 4px 0;
    border: 1px solid var(--line);
    border-radius: 23px;
    background: var(--tile);
    font-size: 15px;
    font-weight: 700;
  }

  .events .row {
    min-height: 72px;
  }
  .events .hours {
    flex: none;
    width: 88px;
    font-size: 14px;
    font-weight: 600;
  }
  .events .hours b,
  .events .hours span {
    display: block;
  }
  .events .hours b {
    font-size: 16px;
  }
  .events .row.now {
    border-color: var(--accent);
    background: var(--accent);
    color: var(--on-accent);
  }
  .events .row.now .note {
    color: inherit;
  }
  .no-events {
    display: flex;
    flex: 1;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    text-align: center;
  }
  .no-events .calendar-mark {
    display: flex;
    align-items: center;
    justify-content: center;
    box-sizing: border-box;
    width: 104px;
    height: 104px;
    border: 1px solid var(--line);
    border-radius: 50%;
    background: var(--tile);
    color: var(--sub);
  }
  .no-events .calendar-mark svg {
    width: 44px;
    height: 44px;
  }
  .no-events .empty {
    padding: 24px 0 0;
    color: var(--ink);
    font-size: 30px;
    font-weight: 700;
  }
  .no-events .next {
    margin: 8px 0 0;
    color: var(--sub);
    font-size: 15px;
    font-weight: 600;
  }

  .weather-now {
    display: flex;
    flex: none;
    align-items: center;
    height: 100px;
    padding: 0 12px;
  }
  .weather-now > svg {
    flex: none;
    width: 70px;
    height: 70px;
  }
  .temp {
    flex: none;
    margin: 0 28px 0 20px;
    font-size: 60px;
    font-weight: 700;
    letter-spacing: -2px;
    line-height: 1;
  }
  .aside {
    min-width: 0;
  }
  .weather-now .aside b {
    display: block;
    font-size: 18px;
  }
  .weather-now .aside span {
    display: block;
    color: var(--sub);
    font-size: 13px;
    font-weight: 600;
  }
  .weather-tabs {
    display: flex;
    flex: none;
    margin-bottom: 12px;
  }
  .weather-tab {
    flex: 1;
    height: 46px;
    border: 1px solid var(--line);
    border-radius: 18px;
    font-size: 15px;
    font-weight: 700;
  }
  .weather-tab.on {
    border-color: var(--accent);
    background: var(--accent);
    color: var(--on-accent);
  }
  .weather-tab + .weather-tab {
    margin-left: 6px;
  }
  .days {
    display: flex;
    flex: 1;
    min-height: 0;
  }
  .entries .row.day,
  .days .row.day {
    display: flex;
    flex: 1;
    flex-direction: column;
    align-items: center;
    min-width: 0;
    margin: 0;
    padding: 14px 2px;
    border: 1px solid var(--edge);
    border-radius: 22px;
    background: var(--tile);
    text-align: center;
  }
  .days .row + .row {
    margin-left: 6px;
  }
  .day .label {
    font-size: 14px;
    font-weight: 700;
  }
  .day svg {
    flex: none;
    width: 30px;
    height: 30px;
    margin: 18px 0;
  }
  .day b {
    font-size: 24px;
  }
  .day .coldest {
    color: var(--sub);
    font-size: 15px;
    font-weight: 600;
  }
  .rain {
    color: #6fb7ff;
    font-size: 13px;
    font-weight: 700;
  }
  .day .rain {
    margin-top: auto;
  }
  .hours-of {
    padding: 0;
  }
  .hours-of .row {
    min-height: 44px;
    margin-bottom: 8px;
    border: 0;
  }
  .hours-of .label {
    width: 100px;
  }
  .hours-of svg {
    flex: none;
    width: 26px;
    height: 26px;
    margin-right: 30px;
  }
  .hours-of b {
    flex: 1;
    font-size: 18px;
  }
  .weather-facts {
    display: grid;
    flex: 1;
    grid-template-columns: 1fr 1fr;
    grid-auto-rows: 72px;
    grid-gap: 8px;
    align-content: start;
    min-height: 0;
    overflow-y: auto;
  }
  .weather-fact {
    min-width: 0;
    padding: 10px 14px;
    overflow: hidden;
    border: 1px solid var(--edge);
    border-radius: 20px;
    background: var(--tile);
  }
  .weather-fact span {
    display: flex;
    align-items: center;
    color: var(--sub);
    font-size: 13px;
    font-weight: 600;
  }
  .weather-fact svg {
    width: 16px;
    height: 16px;
    margin-right: 8px;
  }
  .weather-fact b {
    display: block;
    margin-top: 4px;
    overflow: hidden;
    font-size: 24px;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
`;
