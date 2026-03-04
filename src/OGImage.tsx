import React, { SVGAttributes } from 'react';
import { primaryColor, secondaryColor } from './colors';

const FONT = 'Arial,Helvetica,sans-serif';

export interface OGImageProps {
  airline: string;
  flightNumber: string;
  date: string;
  fromCode: string;
  toCode: string;
  fromCity: string;
  toCity: string;
  depTime: string;
  arrTime: string;
  status: string;
  statusColor: string;
  airlineName: string;
  aircraft: string;
  duration: string;
  depTerminal: string;
  depGate: string;
  arrTerminal: string;
  arrGate: string;
  style?: React.CSSProperties;
}

const SVGArrow = (props: SVGAttributes<SVGGElement> & { size: number }) => {
  const size = props.size;
  const center = size / 2;
  const halfSide = size * 0.5;
  // Diamond width when rotated 45°
  const diamondWidth = halfSide * Math.sqrt(2) * 2;

  return (
    <g stroke='white' strokeWidth={16} {...props}>
      <g transform={`translate(${center} ${center}) rotate(45)`}>
        <path
          d={`M ${-halfSide} ${-halfSide} 
              L ${halfSide} ${-halfSide} 
              L ${halfSide} ${halfSide}`}
          fill='none'
          stroke='inherit'
          strokeWidth='inherit'
          strokeLinecap='round'
          strokeLinejoin='round'
        />
      </g>

      {/* Horizontal arrow body line */}
      <line x1={center - diamondWidth / 2} y1={center} x2={center + diamondWidth / 2} y2={center} stroke='inherit' strokeWidth='inherit' strokeLinecap='round' />
    </g>
  );
};

export default function OGImage(props: OGImageProps): React.ReactElement {
  const { airline, flightNumber, date, fromCode, toCode, fromCity, toCity, depTime, arrTime, status, statusColor, airlineName, aircraft, duration, depTerminal, depGate, arrTerminal, arrGate, style } = props;

  const depSub = [depTerminal, depGate].filter(Boolean).join(' · ');
  const arrSub = [arrTerminal, arrGate].filter(Boolean).join(' · ');

  const width = 1200;
  const height = 630;
  const marginSize = 80;
  const marginLeft = marginSize;
  const marginRight = width - marginSize;
  const marginTop = marginSize;
  const marginBottom = height - marginSize;

  const badgeW = Math.min(260, Math.max(120, status.length * 64));
  const badgeH = 60;
  const badgeX = marginRight - badgeW;
  const badgeY = marginTop - 20;

  const flightInfoY = 280;

  const arrowSize = 40;
  const arrowWidth = (arrowSize * 0.5) * Math.sqrt(2) * 2;

  const airportCodeStyle: SVGAttributes<unknown> = {
    y: 20,
    fontFamily: FONT,
    fontSize: 120,
    fontWeight: 900,
    fill: '#ffffff',
    letterSpacing: -3
  };

  const cityStyle: SVGAttributes<unknown> = {
    y: 90,
    fontFamily: FONT,
    fontSize: 50,
    fontWeight: 600,
    fill: '#cbd5e1'
  };

  const terminalStyle: SVGAttributes<unknown> = {
    y: 145,
    fontFamily: FONT,
    fontSize: 30,
    fill: '#7dd3fc'
  };

  const badgeStyle: SVGAttributes<unknown> = {
    x: badgeX + badgeW / 2,
    y: badgeY + badgeH * 0.66,
    fontFamily: FONT,
    fontSize: 30,
    fontWeight: 800,
    fill: statusColor,
    textAnchor: 'middle',
    letterSpacing: 1.5
  };

  return (
    <svg xmlns='http://www.w3.org/2000/svg' width={width} height={height} viewBox={`0 0 ${width} ${height}`} style={style}>
      <defs>
        <linearGradient id='bg' x1='0' y1='0' x2='1' y2='1'>
          <stop offset='0%' stopColor={secondaryColor} />
          <stop offset='100%' stopColor={secondaryColor} />
        </linearGradient>
      </defs>

      {/* Background */}
      <rect width={width} height={height} fill='url(#bg)' />

      {/* Card */}
      <rect x={0} y={0} width={width} height={height} rx={20} fill={secondaryColor} />
      <rect x={0} y={0} width={width} height={height} rx={20} fill='none' stroke='#2d4a6b' strokeWidth={6} />

      {/* Sky-blue accent bar */}
      {/* <rect x={50} y={50} width={1100} height={6} rx={3} fill='#38bdf8' /> */}

      {/* Airline name */}
      <text x={marginLeft} y={marginTop} fontFamily={FONT} fontSize={24} fontWeight={700} fill='#7dd3fc' letterSpacing={3}>
        {airlineName.toUpperCase()}
      </text>

      {/* Flight number */}
      <text x={marginLeft} y={marginTop + 50} fontFamily={FONT} fontSize={46} fontWeight={900} fill='#ffffff'>
        {airline} {flightNumber}
      </text>

      {/* Date */}
      {/* <text x={marginLeft} y={marginTop + 85} fontFamily={FONT} fontSize={26} fill='#94a3b8'>
        {date}
      </text> */}

      {/* Status badge — outline style so statusColor stays vivid on dark bg */}
      <rect x={badgeX} y={badgeY} width={badgeW} height={badgeH} rx={badgeH * 0.5} fill={`${statusColor}22`} />
      <rect x={badgeX} y={badgeY} width={badgeW} height={badgeH} rx={badgeH * 0.5} fill='none' stroke={statusColor} strokeWidth={2} />
      <text {...badgeStyle}>{status.toUpperCase()}</text>

      {/* Divider */}
      <line x1={marginLeft} y1={marginTop + 85} x2={marginRight} y2={marginTop + 85} stroke='#2d4a6b' strokeWidth={1.5} />

      {/* FROM airport code */}
      <g transform={`translate(${marginLeft}, ${flightInfoY})`}>
        <text {...airportCodeStyle}>{fromCode}</text>
        <text {...cityStyle}>{fromCity}</text>
        <text {...terminalStyle}>{depSub || ''}</text>
      </g>

      {/* Arrow line + arrowhead */}
      <rect rx='3' ry='3' x1={420} y1={310} x2={750} y2={310} fill='#ff6600' />

      <SVGArrow stroke={primaryColor} transform={`translate(${width * 0.5 - arrowWidth * 0.5} , ${height * 0.5 - arrowWidth * 0.5})`} size={80} />
      {/* <line x1={420} y1={310} x2={750} y2={310} stroke='#38bdf8' strokeWidth={2.5} />
      <polygon points='756,310 738,300 738,320' fill='#38bdf8' />
      {duration && (
        <text x={588} y={348} fontFamily={FONT} fontSize={24} fontWeight={600} fill='#7dd3fc' textAnchor='middle'>
          {duration}
        </text>
      )} */}

      {/* TO airport code */}
      <g transform={`translate(${marginRight}, ${flightInfoY})`}>
        <text {...airportCodeStyle} textAnchor='end'>
          {toCode}
        </text>
        <text {...cityStyle} textAnchor='end'>
          {toCity}
        </text>
        <text {...terminalStyle} textAnchor='end'>
          {arrSub || ''}
        </text>
      </g>

      {/* Divider */}
      <line x1={marginLeft} y1={marginBottom - 80} x2={1100} y2={marginBottom - 80} stroke='#2d4a6b' strokeWidth={1.5} />

      {/* DEPARTS */}
      {/* <text x={marginLeft} y={492} fontFamily={FONT} fontSize={20} fontWeight={700} fill='#7dd3fc' letterSpacing={2}>
        DEPARTS
      </text> */}
      <text x={marginLeft} y={marginBottom} fontFamily={FONT} fontSize={56} fontWeight={900} fill='#ffffff'>
        {depTime}
      </text>

      {/* ARRIVES */}
      {/* <text x={marginRight} y={492} fontFamily={FONT} fontSize={20} fontWeight={700} fill='#7dd3fc' letterSpacing={2} textAnchor='end'>
        ARRIVES
      </text> */}
      <text x={marginRight} y={marginBottom} fontFamily={FONT} fontSize={56} fontWeight={900} fill='#ffffff' textAnchor='end'>
        {arrTime}
      </text>

      {/* Aircraft — centered in footer */}
      {/* {aircraft && (
        <text x={600} y={marginBottom} fontFamily={FONT} fontSize={23} fill='#94a3b8' textAnchor='middle'>
          {aircraft}
        </text>
      )} */}
    </svg>
  );
}
