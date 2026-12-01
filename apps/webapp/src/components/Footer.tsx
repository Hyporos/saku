const Footer = () => {
  return (
    <section className="flex justify-center bg-panel h-[80px]">
      <div className="flex justify-center items-center px-4 md:px-8 w-full max-w-[1440px]">
        <p className="text-tertiary text-sm">© {new Date().getFullYear()} Saku</p>
      </div>
    </section>
  );
};

export default Footer;
