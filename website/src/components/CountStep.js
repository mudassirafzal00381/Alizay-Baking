'use client';
import { useEffect } from 'react';
import { countStep } from '../lib/client/steps';

const CountStep = ({ step }) => { useEffect(() => { countStep(step); }, [step]); return null; };
export default CountStep;
