const margin = { top: 25, right: 25, bottom: 80, left: 75 };
const width = 560 - margin.left - margin.right;
const height = 430 - margin.top - margin.bottom;

const tooltip = d3.select("#tooltip");

d3.csv("data.csv").then(data => {
  data.forEach(d => {
    d.year = +d.year;
    d.critic_score = +d.critic_score;
    d.user_score = +d.user_score;
    d.global_sales = +d.global_sales;
  });

  const genres = Array.from(new Set(data.map(d => d.genre))).sort();
  const platforms = Array.from(new Set(data.map(d => d.platform))).sort();

  d3.select("#genreFilter")
    .selectAll("option.genre")
    .data(genres)
    .enter()
    .append("option")
    .attr("class", "genre")
    .attr("value", d => d)
    .text(d => d);

  d3.select("#platformFilter")
    .selectAll("option.platform")
    .data(platforms)
    .enter()
    .append("option")
    .attr("class", "platform")
    .attr("value", d => d)
    .text(d => d);

  d3.selectAll("select").on("change", update);

  update();

  function getFilteredData() {
    const selectedGenre = d3.select("#genreFilter").property("value");
    const selectedPlatform = d3.select("#platformFilter").property("value");

    return data.filter(d =>
      (selectedGenre === "All" || d.genre === selectedGenre) &&
      (selectedPlatform === "All" || d.platform === selectedPlatform)
    );
  }

  function update() {
    const filtered = getFilteredData();
    const scoreType = d3.select("#scoreType").property("value");

    updateSummary(filtered);
    drawBarChart(filtered);
    drawScatterPlot(filtered, scoreType);
    updateTable(filtered);
  }

  function updateSummary(filtered) {
    d3.select("#gameCount").text(filtered.length);

    const avg = filtered.length ? d3.mean(filtered, d => d.global_sales) : 0;
    d3.select("#avgSales").text(avg.toFixed(1) + "M");

    const top = filtered.length ? d3.greatest(filtered, d => d.global_sales) : null;
    d3.select("#topGame").text(top ? `${top.title} (${top.global_sales}M)` : "None");
  }

  function drawBarChart(filtered) {
    d3.select("#barChart").selectAll("*").remove();

    const svg = d3.select("#barChart")
      .append("g")
      .attr("transform", `translate(${margin.left},${margin.top})`);

    const genreSales = Array.from(
      d3.rollup(filtered, v => d3.sum(v, d => d.global_sales), d => d.genre),
      ([genre, sales]) => ({ genre, sales })
    ).sort((a, b) => d3.descending(a.sales, b.sales));

    const x = d3.scaleBand()
      .domain(genreSales.map(d => d.genre))
      .range([0, width])
      .padding(0.25);

    const y = d3.scaleLinear()
      .domain([0, d3.max(genreSales, d => d.sales) || 1])
      .nice()
      .range([height, 0]);

    svg.append("g")
      .attr("transform", `translate(0,${height})`)
      .call(d3.axisBottom(x))
      .selectAll("text")
      .attr("transform", "rotate(-35)")
      .style("text-anchor", "end");

    svg.append("g")
      .call(d3.axisLeft(y));

    svg.append("text")
      .attr("class", "axis-label")
      .attr("x", width / 2)
      .attr("y", height + 70)
      .attr("text-anchor", "middle")
      .text("Genre");

    svg.append("text")
      .attr("class", "axis-label")
      .attr("transform", "rotate(-90)")
      .attr("x", -height / 2)
      .attr("y", -52)
      .attr("text-anchor", "middle")
      .text("Global Sales in Millions");

    svg.selectAll(".bar")
      .data(genreSales)
      .enter()
      .append("rect")
      .attr("class", "bar")
      .attr("x", d => x(d.genre))
      .attr("y", d => y(d.sales))
      .attr("width", x.bandwidth())
      .attr("height", d => height - y(d.sales))
      .on("mousemove", (event, d) => {
        tooltip
          .style("display", "block")
          .style("left", event.pageX + 12 + "px")
          .style("top", event.pageY - 25 + "px")
          .html(`<strong>${d.genre}</strong><br>Total Sales: ${d.sales.toFixed(1)}M`);
      })
      .on("mouseout", () => tooltip.style("display", "none"));
  }

  function drawScatterPlot(filtered, scoreType) {
    d3.select("#scatterPlot").selectAll("*").remove();

    const svg = d3.select("#scatterPlot")
      .append("g")
      .attr("transform", `translate(${margin.left},${margin.top})`);

    const xDomain = scoreType === "critic_score" ? [70, 100] : [0, 10];

    const x = d3.scaleLinear()
      .domain(xDomain)
      .range([0, width]);

    const y = d3.scaleLinear()
      .domain([0, d3.max(filtered, d => d.global_sales) || 1])
      .nice()
      .range([height, 0]);

    svg.append("g")
      .attr("transform", `translate(0,${height})`)
      .call(d3.axisBottom(x));

    svg.append("g")
      .call(d3.axisLeft(y));

    svg.append("text")
      .attr("class", "axis-label")
      .attr("x", width / 2)
      .attr("y", height + 50)
      .attr("text-anchor", "middle")
      .text(scoreType === "critic_score" ? "Critic Score" : "User Score");

    svg.append("text")
      .attr("class", "axis-label")
      .attr("transform", "rotate(-90)")
      .attr("x", -height / 2)
      .attr("y", -52)
      .attr("text-anchor", "middle")
      .text("Global Sales in Millions");

    svg.selectAll(".dot")
      .data(filtered)
      .enter()
      .append("circle")
      .attr("class", "dot")
      .attr("cx", d => x(d[scoreType]))
      .attr("cy", d => y(d.global_sales))
      .attr("r", d => Math.sqrt(d.global_sales) + 3)
      .on("mousemove", (event, d) => {
        tooltip
          .style("display", "block")
          .style("left", event.pageX + 12 + "px")
          .style("top", event.pageY - 25 + "px")
          .html(`
            <strong>${d.title}</strong><br>
            Genre: ${d.genre}<br>
            Platform: ${d.platform}<br>
            Critic: ${d.critic_score}<br>
            User: ${d.user_score}<br>
            Sales: ${d.global_sales}M
          `);
      })
      .on("mouseout", () => tooltip.style("display", "none"));
  }

  function updateTable(filtered) {
    const rows = d3.select("#gameTable")
      .selectAll("tr")
      .data(filtered.sort((a, b) => d3.descending(a.global_sales, b.global_sales)).slice(0, 12));

    rows.enter()
      .append("tr")
      .merge(rows)
      .html(d => `
        <td>${d.title}</td>
        <td>${d.year}</td>
        <td>${d.genre}</td>
        <td>${d.platform}</td>
        <td>${d.critic_score}</td>
        <td>${d.user_score}</td>
        <td>${d.global_sales}M</td>
      `);

    rows.exit().remove();
  }
});
