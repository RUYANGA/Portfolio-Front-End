import TechIcon from "@/components/ui/TechIcon";
import type { SkillGroup } from "@/lib/api/types";

/**
 * Used until skills are marked "core" in the admin. Only those that appear in the skill list
 * are shown, so nothing is claimed that the profile doesn't already list.
 */
const DEFAULT_CORE = ["Python", "Django", "Node.js", "NestJS", "PostgreSQL", "Redis", "Apache Kafka", "Kafka", "AWS", "Docker"];
const MAX_CORE = 8;

export function splitSkills(groups: SkillGroup[], core?: string[]) {
  const all = [...new Set(groups.flatMap((g) => g.skills))];
  const has = new Map(all.map((s) => [s.toLowerCase(), s]));
  const wanted = core?.length ? core : DEFAULT_CORE;
  const coreSkills = [...new Set(wanted.map((s) => has.get(s.toLowerCase())).filter(Boolean) as string[])].slice(0, MAX_CORE);
  const coreSet = new Set(coreSkills);
  const rest = groups.map((g) => ({ name: g.name, skills: g.skills.filter((s) => !coreSet.has(s)) })).filter((g) => g.skills.length);
  return { coreSkills, rest };
}

/** A short core stack, shown prominently; everything else as plain text by area. No bars, no logo wall. */
export default function Skills({ groups, core }: { groups: SkillGroup[]; core?: string[] }) {
  const { coreSkills, rest } = splitSkills(groups, core);
  return (
    <div className="skills-v2">
      {coreSkills.length > 0 && (
        <div data-reveal>
          <h3 className="subheading">Core stack</h3>
          <ul className="core-stack">
            {coreSkills.map((s) => (
              <li key={s}>
                <TechIcon name={s} size={22} />
                <span>{s}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {rest.length > 0 && (
        <div data-reveal>
          <h3 className="subheading">Also experienced with</h3>
          <dl className="also">
            {rest.map((g) => (
              <div key={g.name}>
                <dt>{g.name}</dt>
                <dd>{g.skills.join(", ")}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}
    </div>
  );
}
