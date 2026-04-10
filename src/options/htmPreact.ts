import type { Component, render, createContext, h } from "preact";
import type {
  useCallback,
  useContext,
  useDebugValue,
  useEffect,
  useErrorBoundary,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from "preact/hooks";
import type { html } from "htm/preact";

export type HTMPreact = {
  Component: Component;
  render: typeof render;
  createContext: typeof createContext;
  useCallback: typeof useCallback;
  useContext: typeof useContext;
  useDebugValue: typeof useDebugValue;
  useEffect: typeof useEffect;
  useErrorBoundary: typeof useErrorBoundary;
  useImperativeHandle: typeof useImperativeHandle;
  useLayoutEffect: typeof useLayoutEffect;
  useMemo: typeof useMemo;
  useReducer: typeof useReducer;
  useRef: typeof useRef;
  useState: typeof useState;
  html: typeof html;
  h: typeof h;
};
