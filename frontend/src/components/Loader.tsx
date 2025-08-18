import React from "react";
import "../styles/Loader.css";

interface LoaderProps {
  text?: string;
}

const Loader: React.FC<LoaderProps> = ({ text = "Loading, please wait..." }) => (
  <div className="loader-overlay">
    <div className="loader-spinner"></div>
    <div className="loader-text">{text}</div>
  </div>
);

export default Loader;
