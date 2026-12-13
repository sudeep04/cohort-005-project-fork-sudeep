import { describe, it, expect } from "vitest";
import {
  findNeighbours,
  flattenCourseLessons,
  toCurriculum,
} from "../navigation";

const course = {
  modules: [
    {
      id: 10,
      title: "Basics",
      position: 1,
      lessons: [
        { id: 1, title: "Intro", moduleId: 10, content: "secret" },
        { id: 2, title: "Setup", moduleId: 10, content: "secret" },
      ],
    },
    {
      id: 20,
      title: "Routing",
      position: 2,
      lessons: [{ id: 3, title: "Routes", moduleId: 20, content: "secret" }],
    },
  ],
};

describe("flattenCourseLessons", () => {
  it("lists every lesson in course order with its module", () => {
    expect(flattenCourseLessons(course)).toEqual([
      { id: 1, title: "Intro", moduleId: 10, moduleTitle: "Basics" },
      { id: 2, title: "Setup", moduleId: 10, moduleTitle: "Basics" },
      { id: 3, title: "Routes", moduleId: 20, moduleTitle: "Routing" },
    ]);
  });

  it("returns nothing for a course with no modules", () => {
    expect(flattenCourseLessons({ modules: [] })).toEqual([]);
  });
});

describe("findNeighbours", () => {
  const all = flattenCourseLessons(course);

  it("has no previous lesson on the first lesson", () => {
    expect(findNeighbours(all, 1)).toEqual({
      prevLesson: null,
      nextLesson: all[1],
    });
  });

  it("crosses into the next module", () => {
    expect(findNeighbours(all, 2)).toEqual({
      prevLesson: all[0],
      nextLesson: all[2],
    });
  });

  it("has no next lesson on the last lesson", () => {
    expect(findNeighbours(all, 3)).toEqual({
      prevLesson: all[1],
      nextLesson: null,
    });
  });
});

describe("toCurriculum", () => {
  it("keeps only titles and ids, so lesson content never reaches the outline", () => {
    expect(toCurriculum(course.modules)).toEqual([
      {
        id: 10,
        title: "Basics",
        lessons: [
          { id: 1, title: "Intro" },
          { id: 2, title: "Setup" },
        ],
      },
      { id: 20, title: "Routing", lessons: [{ id: 3, title: "Routes" }] },
    ]);
  });
});
